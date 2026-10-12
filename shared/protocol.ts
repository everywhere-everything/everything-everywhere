// Messages between the Pi's session server, the TV and the director.
export const MAX_PLAYERS = 4;
export const MAX_NAME_LENGTH = 16;

export type Phase = 'waiting' | 'playing';
// `round` grows on every start, so the TV can tell a fresh start from a repeated state message.
export type Session = { phase: Phase; round: number; names: string[] };

export type Command =
  | { type: 'start' }
  | { type: 'stop' }
  | { type: 'rename'; slot: number; name: string };

// `directorUrls` are the addresses the TV shows, so a laptop on the home network can find the director.
export type ServerMessage = { type: 'session'; session: Session; directorUrls: string[] };

export const SOCKET_PATH = '/socket';
