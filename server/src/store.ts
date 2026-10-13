// The Pi's own database (SQLite in the data folder): family and game state that should survive a
// restart, and the credentials set in the director's setup page. Values are JSON under a key.
import Database from 'better-sqlite3';
import type { ActivityEntry, ActivityKind } from '../../shared/protocol.ts';

export type ElevenLabsSettings = { apiKey: string; voiceId: string; model: string };
export type SpotifySettings = { clientId: string; refreshToken: string | null; deviceName: string };
// What each key holds. Adding a key here is the whole schema change.
export type Stored = {
  'family': { game: string; names: string[]; voice: unknown; music: unknown };
  'elevenlabs': ElevenLabsSettings;
  'spotify': SpotifySettings;
  'music.assignments': Record<string, string>;
};
export type Store = {
  get: <K extends keyof Stored>(key: K) => Stored[K] | undefined;
  set: <K extends keyof Stored>(key: K, value: Stored[K]) => void;
  delete: (key: keyof Stored) => void;
  // The activity log: what happened, newest first, trimmed to the last KEEP_ACTIVITY entries.
  log: (kind: ActivityKind, message: string) => ActivityEntry;
  activity: (limit: number) => ActivityEntry[];
  close: () => void;
};

export const KEEP_ACTIVITY = 2000;

// `file` is a path, or ':memory:' in tests.
export function openStore(file: string): Store {
  const db = new Database(file);
  db.pragma('journal_mode = WAL');
  db.exec('CREATE TABLE IF NOT EXISTS state (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at TEXT NOT NULL)');
  db.exec('CREATE TABLE IF NOT EXISTS activity (id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT NOT NULL, kind TEXT NOT NULL, message TEXT NOT NULL)');
  const read = db.prepare<[string], { value: string }>('SELECT value FROM state WHERE key = ?');
  const write = db.prepare('INSERT INTO state (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at');
  const remove = db.prepare('DELETE FROM state WHERE key = ?');
  const append = db.prepare<[string, string, string]>('INSERT INTO activity (at, kind, message) VALUES (?, ?, ?)');
  const trim = db.prepare<[number]>('DELETE FROM activity WHERE id <= ?');
  const recent = db.prepare<[number], ActivityEntry>('SELECT id, at, kind, message FROM activity ORDER BY id DESC LIMIT ?');
  return {
    get: key => {
      const row = read.get(key);
      if (!row) return undefined;
      try { return JSON.parse(row.value); } catch { return undefined; }
    },
    set: (key, value) => { write.run(key, JSON.stringify(value), new Date().toISOString()); },
    delete: key => { remove.run(key); },
    log: (kind, message) => {
      const at = new Date().toISOString();
      const id = Number(append.run(at, kind, message).lastInsertRowid);
      if (id % 100 === 0) trim.run(id - KEEP_ACTIVITY);
      return { id, at, kind, message };
    },
    activity: limit => recent.all(limit),
    close: () => db.close(),
  };
}
