import { FIREFLY_COLOURS, GAMES, MAX_NAME_LENGTH, MAX_PLAYERS } from '../../shared/protocol.ts';
import type { Command, Session, TvStatus } from '../../shared/protocol.ts';

export function createSession(): Session {
  return {
    game: 'platformer', phase: 'waiting', round: 0, names: Array(MAX_PLAYERS).fill(''),
    firefly: { rain: false, owl: false, only: null, releases: 0 },
  };
}

// Names come from any device on the home network; keep them short, printable and on one line.
export function cleanName(value: unknown): string {
  if (typeof value !== 'string') return '';
  return Array.from(value.normalize('NFC').replace(/[\p{C}\s]+/gu, ' ').trim()).slice(0, MAX_NAME_LENGTH).join('').trim();
}

// Anything that is not a well-formed command is ignored rather than trusted.
export function parseCommand(raw: unknown): Command | undefined {
  if (typeof raw !== 'object' || raw === null) return undefined;
  const message = raw as Record<string, unknown>;
  if (message.type === 'start' || message.type === 'stop') return { type: message.type };
  if (message.type === 'rename' && Number.isInteger(message.slot) && typeof message.name === 'string') {
    const slot = message.slot as number;
    if (slot >= 0 && slot < MAX_PLAYERS) return { type: 'rename', slot, name: cleanName(message.name) };
  }
  if (message.type === 'select-game') {
    const game = GAMES.find(item => item === message.game);
    if (game) return { type: 'select-game', game };
  }
  if (message.type === 'firefly-release') return { type: 'firefly-release' };
  if ((message.type === 'firefly-rain' || message.type === 'firefly-owl') && typeof message.on === 'boolean') {
    return { type: message.type, on: message.on };
  }
  if (message.type === 'firefly-only') {
    const colour = FIREFLY_COLOURS.find(item => item === message.colour);
    if (colour || message.colour === null) return { type: 'firefly-only', colour: colour ?? null };
  }
  if (message.type === 'tv-status') {
    const status = parseTvStatus(message.status);
    if (status) return { type: 'tv-status', status };
  }
  return undefined;
}

const TV_STATES = ['waiting', 'playing', 'paused', 'won'] as const;
const count = (value: unknown, max: number) => Number.isFinite(value) ? Math.max(0, Math.min(max, Math.round(value as number))) : 0;
const text = (value: unknown, max: number) => typeof value === 'string' ? value.replace(/[\p{C}]+/gu, ' ').slice(0, max) : '';

function parseTvStatus(raw: unknown): TvStatus | undefined {
  if (typeof raw !== 'object' || raw === null) return undefined;
  const status = raw as Record<string, unknown>;
  const state = TV_STATES.find(item => item === status.state);
  const game = GAMES.find(item => item === status.game);
  if (!state || !game) return undefined;
  return {
    game, state,
    players: count(status.players, MAX_PLAYERS),
    score: text(status.score, 40),
    controllers: Array.isArray(status.controllers) ? status.controllers.slice(0, 8).map(item => text(item, 80)) : [],
    fps: count(status.fps, 1000),
    viewport: text(status.viewport, 40),
    sound: status.sound === 'muted' ? 'muted' : 'on',
  };
}

export function applyCommand(session: Session, command: Command): Session {
  switch (command.type) {
    case 'start': return { ...session, phase: 'playing', round: session.round + 1, firefly: { ...createSession().firefly } };
    case 'stop': return session.phase === 'waiting' ? session : { ...session, phase: 'waiting' };
    case 'tv-status': return session;
    // A new game starts at its own waiting screen, with the director's levers reset.
    case 'select-game': return session.game === command.game ? session : { ...createSession(), game: command.game, names: session.names, round: session.round };
    case 'firefly-release': return { ...session, firefly: { ...session.firefly, releases: session.firefly.releases + 1 } };
    case 'firefly-rain': return session.firefly.rain === command.on ? session : { ...session, firefly: { ...session.firefly, rain: command.on } };
    case 'firefly-owl': return session.firefly.owl === command.on ? session : { ...session, firefly: { ...session.firefly, owl: command.on } };
    case 'firefly-only': return session.firefly.only === command.colour ? session : { ...session, firefly: { ...session.firefly, only: command.colour } };
    case 'rename': {
      if (session.names[command.slot] === command.name) return session;
      const names = session.names.with(command.slot, command.name);
      return { ...session, names };
    }
  }
}
