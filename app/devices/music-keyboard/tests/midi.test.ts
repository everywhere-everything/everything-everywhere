import test from 'node:test';
import assert from 'node:assert/strict';
import { dialLevel, startMidi, type MidiLibrary, type Profiles } from '../server/midi.ts';
import { applyCommand, createSession } from '../../../server/src/session.ts';
import { IDENTITY_REQUEST, emptyProfile, learn, readMessage, type MidiProfile } from '../midi-profile.ts';
import type { Command, Session } from '#shared/protocol.ts';

const KEYSTATION = 'Keystation 49 MK3:Keystation 49 MK3 MIDI 1 20:0';
const THROUGH = 'Midi Through:Midi Through Port-0 14:0';

// A keyboard that can be played, unplugged and listened to, in place of @julusian/midi.
function fakeKeyboard(name: string, output: 'present' | 'absent') {
  const sent: number[][] = [];
  const state = { plugged: true, play: (_bytes: number[]) => {} };
  const library: MidiLibrary = {
    inputs: () => (state.plugged ? [THROUGH, name] : [THROUGH]),
    outputs: () => (state.plugged && output === 'present' ? [THROUGH, name] : [THROUGH]),
    openInput: (_name, onMessage) => { state.play = onMessage; return { close: () => {} }; },
    openOutput: () => ({ send: bytes => { sent.push(bytes); }, close: () => {} }),
  };
  return { library, sent, play: (...messages: number[][]) => messages.forEach(bytes => state.play(bytes)), unplug: () => { state.plugged = false; } };
}

function memoryProfiles(saved: Record<string, MidiProfile> = {}): Profiles & { saved: Record<string, MidiProfile> } {
  return { saved, get: name => saved[name], set: (name, profile) => { saved[name] = profile; } };
}

function played(...messages: number[][]): MidiProfile {
  return messages.reduce((profile, bytes) => learn(profile, readMessage(bytes)!), emptyProfile());
}

function cockpit(): Session {
  return applyCommand(createSession(), { type: 'select-game', game: 'cockpit' });
}

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

test('a knob sets the dial only once it is known to be a knob, and buttons and pedals never do', () => {
  const profile = played([0xb0, 1, 0], [0xb0, 1, 50], [0xb0, 1, 127], [0xb0, 20, 127], [0xb0, 64, 127]);

  assert.equal(dialLevel({ kind: 'control', channel: 0, number: 1, value: 127 }, profile), 1);
  assert.equal(dialLevel({ kind: 'control', channel: 0, number: 20, value: 127 }, profile), undefined);
  assert.equal(dialLevel({ kind: 'control', channel: 0, number: 64, value: 127 }, profile), undefined);
  assert.equal(dialLevel({ kind: 'control', channel: 0, number: 2, value: 127 }, profile), undefined);
});

test('keys spread the dial over C2 to C7 at first, then over the keys learnt', () => {
  const learnt = played([0x90, 48, 80], [0x90, 72, 80]);

  assert.equal(dialLevel({ kind: 'key', channel: 0, note: 66, velocity: 90 }, emptyProfile()), 0.5);
  assert.equal(dialLevel({ kind: 'key', channel: 0, note: 60, velocity: 90 }, learnt), 0.5);
  assert.equal(dialLevel({ kind: 'key', channel: 9, note: 36, velocity: 90 }, played([0x99, 36, 90])), undefined);
});

test('a keyboard is found, skipping the loopback port, asked who it is, and its loss is noticed', async () => {
  const keyboard = fakeKeyboard(KEYSTATION, 'present');
  const changes: string[] = [];
  const midi = await startMidi({ session: cockpit, apply: () => {}, onChange: () => changes.push('change'), library: keyboard.library, scanMs: 5 });

  const found = midi.status();
  keyboard.unplug();
  await wait(20);
  midi.close();

  assert.deepEqual(found, { name: 'Keystation 49 MK3', output: 'present', profile: emptyProfile() });
  assert.deepEqual(keyboard.sent, [IDENTITY_REQUEST]);
  assert.equal(midi.status(), null);
  assert.deepEqual(changes, ['change', 'change']);
});

test('what is played is learnt, saved by the keyboard\'s name and found again next time', async () => {
  const keyboard = fakeKeyboard(KEYSTATION, 'absent');
  const profiles = memoryProfiles();
  const first = await startMidi({ session: createSession, apply: () => {}, onChange: () => {}, library: keyboard.library, profiles });

  keyboard.play([0x90, 36, 40], [0x90, 84, 110], [0xb0, 64, 127]);
  first.close();
  const second = await startMidi({ session: createSession, apply: () => {}, onChange: () => {}, library: keyboard.library, profiles });

  assert.deepEqual(profiles.saved['Keystation 49 MK3'].notes, [36, 84]);
  assert.deepEqual(second.status()?.profile, profiles.saved['Keystation 49 MK3']);
  second.close();
});

test('the parent\'s answer about sound is kept, and learning again starts from nothing', async () => {
  const keyboard = fakeKeyboard(KEYSTATION, 'present');
  const midi = await startMidi({ session: createSession, apply: () => {}, onChange: () => {}, library: keyboard.library });

  keyboard.play([0x90, 60, 100]);
  midi.setSound('yes');
  const answered = midi.status()?.profile;
  midi.forget();
  const forgotten = midi.status()?.profile;
  midi.close();

  assert.equal(answered?.sound, 'yes');
  assert.deepEqual(answered?.notes, [60]);
  assert.deepEqual(forgotten, emptyProfile());
  assert.deepEqual(keyboard.sent, [IDENTITY_REQUEST, IDENTITY_REQUEST]);
});

test('in the cockpit a turning knob moves the dial, and a fast turn sends only the latest level', async () => {
  const keyboard = fakeKeyboard(KEYSTATION, 'absent');
  const commands: Command[] = [];
  const midi = await startMidi({ session: cockpit, apply: command => commands.push(command), onChange: () => {}, library: keyboard.library });

  keyboard.play([0xb0, 1, 0], [0xb0, 1, 1], [0xb0, 1, 2], [0xb0, 1, 64], [0xb0, 1, 127]);
  await wait(80);
  midi.close();

  assert.deepEqual(commands, [
    { type: 'cockpit-repair', action: { kind: 'dial', level: 2 / 127 } },
    { type: 'cockpit-repair', action: { kind: 'dial', level: 1 } },
  ]);
});

test('outside the cockpit the keyboard sends nothing', async () => {
  const keyboard = fakeKeyboard(KEYSTATION, 'absent');
  const commands: Command[] = [];
  const midi = await startMidi({ session: createSession, apply: command => commands.push(command), onChange: () => {}, library: keyboard.library });

  keyboard.play([0x90, 60, 100]);
  midi.close();

  assert.deepEqual(commands, []);
});

test('a keyboard that takes notes back plays a rising chime, then lets the notes go', async () => {
  const keyboard = fakeKeyboard(KEYSTATION, 'present');
  const midi = await startMidi({ session: cockpit, apply: () => {}, onChange: () => {}, library: keyboard.library });

  midi.chime();
  await wait(1400);
  midi.close();

  assert.deepEqual(keyboard.sent.filter(bytes => bytes[0] === 0x90).map(bytes => bytes[1]), [60, 64, 67, 72]);
  assert.deepEqual(keyboard.sent.filter(bytes => bytes[0] === 0x80).map(bytes => bytes[1]), [60, 64, 67, 72]);
});
