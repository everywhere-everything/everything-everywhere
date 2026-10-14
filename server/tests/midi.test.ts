import test from 'node:test';
import assert from 'node:assert/strict';
import { dialLevel, readMessage, startMidi, type MidiLibrary } from '../src/midi.ts';
import { applyCommand, createSession } from '../src/session.ts';
import type { Command, Session } from '../../shared/protocol.ts';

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
  return { library, sent, play: (bytes: number[]) => state.play(bytes), unplug: () => { state.plugged = false; } };
}

function cockpit(): Session {
  return applyCommand(createSession(), { type: 'select-game', game: 'cockpit' });
}

test('pressed keys and moved controls are read on any channel; releases are not', () => {
  assert.deepEqual(readMessage([0x93, 60, 100]), { kind: 'key', note: 60, velocity: 100 });
  assert.deepEqual(readMessage([0xb0, 1, 64]), { kind: 'control', number: 1, value: 64 });
  assert.equal(readMessage([0x90, 60, 0]), undefined);
  assert.equal(readMessage([0x80, 60, 0]), undefined);
  assert.equal(readMessage([0xe0, 0, 64]), undefined);
});

test('the mod wheel and knobs set the dial, pedals do not, and keys spread it from low to high', () => {
  assert.equal(dialLevel({ kind: 'control', number: 1, value: 127 }), 1);
  assert.equal(dialLevel({ kind: 'control', number: 74, value: 0 }), 0);
  assert.equal(dialLevel({ kind: 'control', number: 64, value: 127 }), undefined);
  assert.equal(dialLevel({ kind: 'key', note: 66, velocity: 90 }), 0.5);
  assert.equal(dialLevel({ kind: 'key', note: 21, velocity: 90 }), 0);
  assert.equal(dialLevel({ kind: 'key', note: 108, velocity: 90 }), 1);
});

test('a keyboard is found, skipping the loopback port, and its loss is noticed', async () => {
  const keyboard = fakeKeyboard(KEYSTATION, 'absent');
  const changes: string[] = [];
  const midi = await startMidi({ session: cockpit, apply: () => {}, onChange: () => changes.push('change'), library: keyboard.library, scanMs: 5 });

  const found = midi.status();
  keyboard.unplug();
  await new Promise(resolve => setTimeout(resolve, 20));
  midi.close();

  assert.deepEqual(found, { name: 'Keystation 49 MK3', output: 'absent' });
  assert.equal(midi.status(), null);
  assert.deepEqual(changes, ['change', 'change']);
});

test('in the cockpit the mod wheel turns the pressure dial, and a fast turn sends only the latest level', async () => {
  const keyboard = fakeKeyboard(KEYSTATION, 'absent');
  const commands: Command[] = [];
  const midi = await startMidi({ session: cockpit, apply: command => commands.push(command), onChange: () => {}, library: keyboard.library });

  keyboard.play([0xb0, 1, 0]);
  keyboard.play([0xb0, 1, 64]);
  keyboard.play([0xb0, 1, 127]);
  await new Promise(resolve => setTimeout(resolve, 80));
  midi.close();

  assert.deepEqual(commands, [
    { type: 'cockpit-repair', action: { kind: 'dial', level: 0 } },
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
  await new Promise(resolve => setTimeout(resolve, 1400));
  midi.close();

  assert.deepEqual(keyboard.sent.filter(bytes => bytes[0] === 0x90).map(bytes => bytes[1]), [60, 64, 67, 72]);
  assert.deepEqual(keyboard.sent.filter(bytes => bytes[0] === 0x80).map(bytes => bytes[1]), [60, 64, 67, 72]);
});
