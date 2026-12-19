// The Pi's own database (SQLite in the data folder): family and game state that should survive a
// restart, and the credentials set in the director's setup page. Values are JSON under a key.
import Database from 'better-sqlite3';
import type { Inventory } from '#devices/capabilities.ts';
import type { GamePlan } from '#shared/plans.ts';
import type { World } from '#shared/worlds.ts';
import type { ActivityEntry, ActivityKind, WorldSongs } from '#shared/protocol.ts';

export type ElevenLabsSettings = { apiKey: string; voiceId: string; model: string };
export type SpotifySettings = { clientId: string; refreshToken: string | null; deviceName: string };

// What each key holds. Adding a key here is the whole schema change.
export type Stored = {
  'family': { game: string; names: string[]; people?: unknown; language?: unknown; voice: unknown; music: unknown; plan?: unknown; world?: unknown; welcome?: unknown; madscan?: unknown; cockpitLevel?: unknown; platformerLevel?: unknown };
  'elevenlabs': ElevenLabsSettings;
  'spotify': SpotifySettings;
  // Per world id: the songs the family kept for it and the ones never to play there.
  'world.songs': Record<string, WorldSongs>;
  'inventory': Inventory;
  // Plans written by the parent; the built-in ones live in app/shared/plans.ts.
  'plans': GamePlan[];
  // Worlds made or changed by the family; the built-in ones live in app/shared/worlds.ts.
  'worlds': World[];
  // What was learnt about each music keyboard, by its name; checked when read (app/devices/music-keyboard/midi-profile.ts).
  'midi.profiles': Record<string, unknown>;
  // The family's printer and scanner, by address and the name they go by; checked when read.
  'paper': { printer: { url: string; name: string } | null; scanner: { url: string; name: string } | null };
};
export type Store = {
  get: <K extends keyof Stored>(key: K) => Stored[K] | undefined;
  set: <K extends keyof Stored>(key: K, value: Stored[K]) => void;
  delete: (key: keyof Stored) => void;
  // The activity log: what happened, newest first, trimmed to the last KEEP_ACTIVITY entries.
  log: (kind: ActivityKind, message: string, detail?: string) => ActivityEntry;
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
  if (!db.prepare<[], { name: string }>('PRAGMA table_info(activity)').all().some(column => column.name === 'detail')) {
    db.exec('ALTER TABLE activity ADD COLUMN detail TEXT');
  }
  // The AI gamekeeper has been removed: its saved keys, settings, usage and chat are deleted from older databases.
  db.exec("DELETE FROM state WHERE key IN ('anthropic', 'openai', 'gamekeeper', 'story')");
  db.exec('DROP TABLE IF EXISTS ai_usage');
  db.exec('DROP TABLE IF EXISTS chat');
  const read = db.prepare<[string], { value: string }>('SELECT value FROM state WHERE key = ?');
  const write = db.prepare('INSERT INTO state (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at');
  const remove = db.prepare('DELETE FROM state WHERE key = ?');
  const append = db.prepare<[string, string, string, string | null]>('INSERT INTO activity (at, kind, message, detail) VALUES (?, ?, ?, ?)');
  const trim = db.prepare<[number]>('DELETE FROM activity WHERE id <= ?');
  const recent = db.prepare<[number], ActivityEntry>('SELECT id, at, kind, message, detail FROM activity ORDER BY id DESC LIMIT ?');
  return {
    get: key => {
      const row = read.get(key);
      if (!row) return undefined;
      try { return JSON.parse(row.value); } catch { return undefined; }
    },
    set: (key, value) => { write.run(key, JSON.stringify(value), new Date().toISOString()); },
    delete: key => { remove.run(key); },
    log: (kind, message, detail) => {
      const at = new Date().toISOString();
      const id = Number(append.run(at, kind, message, detail ?? null).lastInsertRowid);
      if (id % 100 === 0) trim.run(id - KEEP_ACTIVITY);
      return detail ? { id, at, kind, message, detail } : { id, at, kind, message };
    },
    activity: limit => recent.all(limit),
    close: () => db.close(),
  };
}
