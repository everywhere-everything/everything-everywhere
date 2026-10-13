// The Pi's own database (SQLite in the data folder): family and game state that should survive a
// restart, and the credentials set in the director's setup mode. Values are JSON under a key.
import Database from 'better-sqlite3';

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
  close: () => void;
};

// `file` is a path, or ':memory:' in tests.
export function openStore(file: string): Store {
  const db = new Database(file);
  db.pragma('journal_mode = WAL');
  db.exec('CREATE TABLE IF NOT EXISTS state (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at TEXT NOT NULL)');
  const read = db.prepare<[string], { value: string }>('SELECT value FROM state WHERE key = ?');
  const write = db.prepare('INSERT INTO state (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at');
  const remove = db.prepare('DELETE FROM state WHERE key = ?');
  return {
    get: key => {
      const row = read.get(key);
      if (!row) return undefined;
      try { return JSON.parse(row.value); } catch { return undefined; }
    },
    set: (key, value) => { write.run(key, JSON.stringify(value), new Date().toISOString()); },
    delete: key => { remove.run(key); },
    close: () => db.close(),
  };
}
