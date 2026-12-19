import test from 'node:test';
import Database from 'better-sqlite3';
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
  first.set('inventory', { items: [{ kind: 'tv', count: 1, note: '' }], places: [] });
  first.set('elevenlabs', { apiKey: 'one', voiceId: 'v', model: 'm' });
  first.set('elevenlabs', { apiKey: 'two', voiceId: 'v', model: 'm' });
  first.close();

  const second = openStore(file);

  assert.deepEqual(second.get('inventory')?.items, [{ kind: 'tv', count: 1, note: '' }]);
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

test('keys and usage left by the removed gamekeeper are deleted when the database opens', async t => {
  const dir = await mkdtemp(path.join(tmpdir(), 'machine-room-db-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const file = path.join(dir, 'machine-room.db');
  const old = new Database(file);
  old.exec('CREATE TABLE state (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at TEXT NOT NULL)');
  old.exec("INSERT INTO state VALUES ('anthropic', '{\"apiKey\":\"k\"}', 'then'), ('openai', '{\"apiKey\":\"k\"}', 'then'), ('family', '{}', 'then')");
  old.exec('CREATE TABLE chat (n INTEGER PRIMARY KEY, entry TEXT)');
  old.close();

  const store = openStore(file);
  const raw = new Database(file);

  assert.deepEqual(raw.prepare('SELECT key FROM state ORDER BY key').all(), [{ key: 'family' }]);
  assert.equal(raw.prepare("SELECT name FROM sqlite_master WHERE name = 'chat'").get(), undefined);
  raw.close();
  store.close();
});
