import { MAX_NAME_LENGTH, MAX_PLAYERS } from '../../shared/protocol.ts';
import type { Command, Session } from '../../shared/protocol.ts';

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
  return undefined;
}

export function applyCommand(session: Session, command: Command): Session {
  switch (command.type) {
    case 'start': return { ...session, phase: 'playing', round: session.round + 1 };
    case 'stop': return session.phase === 'waiting' ? session : { ...session, phase: 'waiting' };
    case 'rename': {
      if (session.names[command.slot] === command.name) return session;
      const names = session.names.with(command.slot, command.name);
      return { ...session, names };
    }
  }
}
