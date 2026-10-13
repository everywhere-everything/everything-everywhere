import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { openStore } from '../src/store.ts';
import { applyCommand, createSession, familyOf, restoreSession } from '../src/session.ts';

test('saved values survive closing and reopening the database', async t => {
  const dir = await mkdtemp(path.join(tmpdir(), 'machine-room-db-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const file = path.join(dir, 'machine-room.db');
  const first = openStore(file);
  first.set('music.assignments', { cockpit: 'spotify:playlist:37i9dQZF1DX0XUsuxWHRQd' });
  first.set('elevenlabs', { apiKey: 'one', voiceId: 'v', model: 'm' });
  first.set('elevenlabs', { apiKey: 'two', voiceId: 'v', model: 'm' });
  first.close();

  const second = openStore(file);

  assert.deepEqual(second.get('music.assignments'), { cockpit: 'spotify:playlist:37i9dQZF1DX0XUsuxWHRQd' });
  assert.equal(second.get('elevenlabs')?.apiKey, 'two');
  assert.equal(second.get('spotify'), undefined);
  second.close();
});

test('a restart restores the game, names and settings, at the waiting screen', () => {
  const played = [
    { type: 'select-game', game: 'cockpit' }, { type: 'rename', slot: 1, name: 'Pip' }, { type: 'start' },
    { type: 'voice-engine', engine: 'piper' }, { type: 'music-auto', auto: 'off' },
  ].reduce((session, command) => applyCommand(session, command as never), createSession());

  const restored = restoreSession(JSON.parse(JSON.stringify(familyOf(played))));

  assert.equal(restored.game, 'cockpit');
  assert.deepEqual(restored.names, ['', 'Pip', '', '']);
  assert.equal(restored.phase, 'waiting');
  assert.deepEqual(restored.voice, { narrator: 'on', engine: 'piper' });
  assert.deepEqual(restored.music, { auto: 'off' });
});

test('anything odd in the saved family state is ignored', () => {
  const restored = restoreSession({ game: 'chess', names: ['A\u0000da', 42 as never], voice: 'loud', music: null });

  assert.equal(restored.game, 'platformer');
  assert.deepEqual(restored.names, ['A da', '', '', '']);
  assert.deepEqual(restored.voice, { narrator: 'on', engine: 'elevenlabs' });
});
