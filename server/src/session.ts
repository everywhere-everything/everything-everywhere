import { MAX_NAME_LENGTH, MAX_PLAYERS } from '../../shared/protocol.ts';
import type { Command, Session, TvStatus } from '../../shared/protocol.ts';

export function createSession(): Session {
  return { phase: 'waiting', round: 0, names: Array(MAX_PLAYERS).fill('') };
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
  if (!state) return undefined;
  return {
    state,
    players: count(status.players, MAX_PLAYERS),
    diamonds: count(status.diamonds, 99),
    controllers: Array.isArray(status.controllers) ? status.controllers.slice(0, 8).map(item => text(item, 80)) : [],
    fps: count(status.fps, 1000),
    viewport: text(status.viewport, 40),
    sound: status.sound === 'muted' ? 'muted' : 'on',
  };
}

export function applyCommand(session: Session, command: Command): Session {
  switch (command.type) {
    case 'start': return { ...session, phase: 'playing', round: session.round + 1 };
    case 'stop': return session.phase === 'waiting' ? session : { ...session, phase: 'waiting' };
    case 'tv-status': return session;
    case 'rename': {
      if (session.names[command.slot] === command.name) return session;
      const names = session.names.with(command.slot, command.name);
      return { ...session, names };
    }
  }
}
