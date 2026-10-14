import test from 'node:test';
import assert from 'node:assert/strict';
import { describeChanges, describeCommand, describeLabEvent, type Snapshot } from '../src/activity.ts';
import { applyCommand, createSession } from '../src/session.ts';
import { openStore, KEEP_ACTIVITY } from '../src/store.ts';
import type { Command } from '#shared/protocol.ts';

const describe = (command: Command, session = createSession()) => describeCommand(command, session, applyCommand(session, command));

test('the log says what happened without names or keys', () => {
  const notes = [
    describe({ type: 'rename', slot: 1, name: 'Pip' }),
    describe({ type: 'setup-elevenlabs', apiKey: 'sk_supersecret_9876', voiceId: 'voice1', model: 'm' }),
    describe({ type: 'select-game', game: 'cockpit' }),
    describe({ type: 'start' }),
  ];

  assert.deepEqual(notes.map(note => note?.message), [
    'Player 2 renamed', 'ElevenLabs key saved (…9876), voice voice1', 'Game chosen: Cockpit', 'Round 1 started: Platformer',
  ]);
  assert.equal(JSON.stringify(notes).includes('Pip'), false);
  assert.equal(JSON.stringify(notes).includes('supersecret'), false);
});

test('nothing is logged for commands that change nothing', () => {
  assert.equal(describe({ type: 'stop' }), undefined);
  assert.equal(describe({ type: 'select-game', game: 'platformer' }), undefined);
});

test('what happens in the lab is described, leaving out movements and the live picture', () => {
  const notes = [
    describeLabEvent({ source: 'stream-deck', key: 2 }),
    describeLabEvent({ source: 'music-keyboard', bytes: [0x90, 60, 100] }),
    describeLabEvent({ source: 'phone', seat: 'left', report: { kind: 'delay', ms: 42 } }),
    describeLabEvent({ source: 'dev-lab', outcome: 'not-possible', text: 'No printer answered.' }),
  ];

  assert.deepEqual(notes.map(note => note && `${note.kind}: ${note.message}`), [
    'lab: Stream Deck: key 3 pressed', 'lab: Music keyboard: C4 at velocity 100', 'lab: left phone: 42 ms to the Pi and back', 'lab: Pi: No printer answered.',
  ]);
  assert.equal(describeLabEvent({ source: 'phone', seat: 'left', report: { kind: 'tilt', sideways: 0, forwards: 0 } }), undefined);
  assert.equal(describeLabEvent({ source: 'live-picture', signal: { kind: 'hang-up' } }), undefined);
});

test('hardware and services coming and going are described', () => {
  const before: Snapshot = { tv: 'cockpit', deck: null, midi: null, piper: 'ready', elevenlabs: 'ready', whisper: 'ready', spotify: 'ready', spotifyError: null, printer: null, scanner: null };
  const after: Snapshot = { ...before, tv: null, deck: 'Stream Deck Mini', elevenlabs: 'failing', spotify: 'failing', spotifyError: 'Spotify cannot see the WiiM.' };

  const messages = describeChanges(before, after).map(note => note.message);

  assert.deepEqual(messages, ['TV stopped responding', 'Stream Deck Mini connected', 'ElevenLabs: failing', 'Spotify: Spotify cannot see the WiiM.']);
  assert.deepEqual(describeChanges(after, after), []);
});

test('the log keeps the newest entries and trims old ones', () => {
  const store = openStore(':memory:');

  for (let i = 1; i <= KEEP_ACTIVITY + 100; i++) store.log('system', `entry ${i}`);
  const recent = store.activity(3);
  const oldest = store.activity(KEEP_ACTIVITY + 100).at(-1);

  assert.deepEqual(recent.map(entry => entry.message), [`entry ${KEEP_ACTIVITY + 100}`, `entry ${KEEP_ACTIVITY + 99}`, `entry ${KEEP_ACTIVITY + 98}`]);
  assert.equal(oldest?.message, 'entry 101');
});
