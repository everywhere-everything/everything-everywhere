// The Pi's own database (SQLite in the data folder): family and game state that should survive a
// restart, and the credentials set in the director's setup page. Values are JSON under a key.
import Database from 'better-sqlite3';
import type { StorySettings } from './gamekeeper/storyteller.ts';
import type { Inventory } from '#shared/capabilities.ts';
import type { GamePlan } from '#shared/plans.ts';
import type { World } from '#shared/worlds.ts';
import type { ActivityEntry, ActivityKind, CallPurpose, CallUsage, ChatEntry, GamekeeperProvider, Layer, UsageTotals, WorldSongs } from '#shared/protocol.ts';

export type ElevenLabsSettings = { apiKey: string; voiceId: string; model: string };
export type SpotifySettings = { clientId: string; refreshToken: string | null; deviceName: string };
export type GamekeeperSettings = { provider: GamekeeperProvider; dailyCapEur: number; eurPerUsd: number };

// What each key holds. Adding a key here is the whole schema change.
export type Stored = {
  'family': { game: string; names: string[]; people?: unknown; language?: unknown; voice: unknown; music: unknown; plan?: unknown; world?: unknown; welcome?: unknown; madscan?: unknown; cockpitLevel?: unknown; platformerLevel?: unknown };
  'elevenlabs': ElevenLabsSettings;
  'spotify': SpotifySettings;
  // Per world id: the songs the family kept for it and the ones never to play there.
  'world.songs': Record<string, WorldSongs>;
  'gamekeeper': GamekeeperSettings;
  'anthropic': { apiKey: string };
  'openai': { apiKey: string };
  'story': StorySettings;
  'inventory': Inventory;
  // Plans written by the parent or the game designer; the built-in ones live in app/shared/plans.ts.
  'plans': GamePlan[];
  // Worlds made or changed by the family or the world builder; the built-in ones live in app/shared/worlds.ts.
  'worlds': World[];
  // What was learnt about each music keyboard, by its name; checked when read (app/shared/midi-profile.ts).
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
  // Every gamekeeper model call, for the usage and cost shown on the setup page and the daily cap.
  recordUsage: (usage: CallUsage) => void;
  usageSince: (since: Date) => UsageTotals;
  usageByModel: (since: Date) => { model: string; calls: number; costUsd: number }[];
  usageByPurpose: (since: Date) => { purpose: CallPurpose; calls: number; costUsd: number }[];
  // The gamekeeper chat, so it survives a reload and a restart.
  saveChat: (entry: ChatEntry) => void;
  chat: (limit: number) => ChatEntry[];
  clearChat: () => void;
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
  db.exec(`CREATE TABLE IF NOT EXISTS ai_usage (id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT NOT NULL, provider TEXT NOT NULL, model TEXT NOT NULL,
    layer INTEGER NOT NULL, input_tokens INTEGER NOT NULL, output_tokens INTEGER NOT NULL, cache_read_tokens INTEGER NOT NULL,
    cache_write_tokens INTEGER NOT NULL, cost_usd REAL NOT NULL)`);
  // Added with the storyteller; older databases gain the column with every earlier call counted as chat.
  if (!db.prepare<[], { name: string }>('PRAGMA table_info(ai_usage)').all().some(column => column.name === 'purpose')) {
    db.exec("ALTER TABLE ai_usage ADD COLUMN purpose TEXT NOT NULL DEFAULT 'chat'");
  }
  db.exec('CREATE TABLE IF NOT EXISTS chat (n INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT NOT NULL UNIQUE, at TEXT NOT NULL, entry TEXT NOT NULL)');
  const read = db.prepare<[string], { value: string }>('SELECT value FROM state WHERE key = ?');
  const write = db.prepare('INSERT INTO state (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at');
  const remove = db.prepare('DELETE FROM state WHERE key = ?');
  const append = db.prepare<[string, string, string, string | null]>('INSERT INTO activity (at, kind, message, detail) VALUES (?, ?, ?, ?)');
  const trim = db.prepare<[number]>('DELETE FROM activity WHERE id <= ?');
  const recent = db.prepare<[number], ActivityEntry>('SELECT id, at, kind, message, detail FROM activity ORDER BY id DESC LIMIT ?');
  const addUsage = db.prepare(`INSERT INTO ai_usage (at, provider, model, layer, purpose, input_tokens, output_tokens, cache_read_tokens, cache_write_tokens, cost_usd)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
  const purposes = db.prepare<[string], { purpose: CallPurpose; calls: number; costUsd: number }>(
    'SELECT purpose, COUNT(*) calls, SUM(cost_usd) costUsd FROM ai_usage WHERE at >= ? GROUP BY purpose ORDER BY purpose');
  type Totals = { calls: number; cost: number; input: number; output: number; cached: number };
  const totals = db.prepare<[string], Totals>(`SELECT COUNT(*) calls, COALESCE(SUM(cost_usd), 0) cost, COALESCE(SUM(input_tokens), 0) input,
    COALESCE(SUM(output_tokens), 0) output, COALESCE(SUM(cache_read_tokens), 0) cached FROM ai_usage WHERE at >= ?`);
  const layers = db.prepare<[string], { layer: Layer; calls: number }>('SELECT layer, COUNT(*) calls FROM ai_usage WHERE at >= ? GROUP BY layer');
  const models = db.prepare<[string], { model: string; calls: number; costUsd: number }>(
    'SELECT model, COUNT(*) calls, SUM(cost_usd) costUsd FROM ai_usage WHERE at >= ? GROUP BY model ORDER BY costUsd DESC, calls DESC');
  const putChat = db.prepare('INSERT INTO chat (id, at, entry) VALUES (?, ?, ?) ON CONFLICT (id) DO UPDATE SET entry = excluded.entry');
  const readChat = db.prepare<[number], { entry: string }>('SELECT entry FROM (SELECT n, entry FROM chat ORDER BY n DESC LIMIT ?) ORDER BY n');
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
    recordUsage: usage => {
      addUsage.run(new Date().toISOString(), usage.provider, usage.model, usage.layer, usage.purpose, usage.inputTokens, usage.outputTokens,
        usage.cacheReadTokens, usage.cacheWriteTokens, usage.costUsd);
    },
    usageSince: since => {
      const row = totals.get(since.toISOString())!;
      const byLayer: Record<Layer, number> = { 0: 0, 1: 0, 2: 0 };
      for (const { layer, calls } of layers.all(since.toISOString())) byLayer[layer] = calls;
      return { calls: row.calls, costUsd: row.cost, inputTokens: row.input, outputTokens: row.output, cacheReadTokens: row.cached, byLayer };
    },
    usageByModel: since => models.all(since.toISOString()),
    usageByPurpose: since => purposes.all(since.toISOString()),
    saveChat: entry => { putChat.run(entry.id, entry.at, JSON.stringify(entry)); },
    // A row that cannot be read is left out rather than taking the server down.
    chat: limit => readChat.all(limit).flatMap(row => { try { return [JSON.parse(row.entry) as ChatEntry]; } catch { return []; } }),
    clearChat: () => { db.exec('DELETE FROM chat'); },
    close: () => db.close(),
  };
}
