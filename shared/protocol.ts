// Messages between the Pi's session server, the TV and the director.
export const MAX_PLAYERS = 4;
export const MAX_NAME_LENGTH = 16;

export type Phase = 'waiting' | 'playing';
// `round` grows on every start, so the TV can tell a fresh start from a repeated state message.
export type Session = { phase: Phase; round: number; names: string[] };

// What the TV reports about itself, so the director can see the game without looking at the screen.
export type TvState = 'waiting' | 'playing' | 'paused' | 'won';
export type TvStatus = {
  state: TvState; players: number; diamonds: number; controllers: string[];
  fps: number; viewport: string; sound: 'on' | 'muted';
};

export type Command =
  | { type: 'start' }
  | { type: 'stop' }
  | { type: 'rename'; slot: number; name: string }
  | { type: 'tv-status'; status: TvStatus };

// Pi firmware flags: `now` is the current state, `sinceBoot` anything that happened since power-on.
export type ThrottleFlag = 'under-voltage' | 'frequency-capped' | 'throttled' | 'soft-temperature-limit';
export type Health = {
  release: string | null; uptimeSeconds: number; serverUptimeSeconds: number;
  load: number[]; cpus: number;
  memory: { totalBytes: number; availableBytes: number };
  disk: { totalBytes: number; freeBytes: number } | null;
  temperatureC: number | null;
  throttle: { now: ThrottleFlag[]; sinceBoot: ThrottleFlag[] } | null;
  wifi: { device: string; signalDbm: number } | null;
};
// `tv` is null when no TV has reported recently; `tvSeenSecondsAgo` says how stale the last report is.
export type Status = { health: Health; tv: TvStatus | null; tvSeenSecondsAgo: number | null };

// `directorUrls` are the addresses the TV shows, so a laptop on the home network can find the director.
export type ServerMessage =
  | { type: 'session'; session: Session; directorUrls: string[] }
  | { type: 'status'; status: Status };

export const SOCKET_PATH = '/socket';
