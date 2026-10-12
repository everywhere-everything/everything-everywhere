import { FIREFLY_COLOURS, GAMES } from '../../shared/protocol.ts';
import type { Command, Session } from '../../shared/protocol.ts';
import type { Icon } from './deck-icons.ts';

export type Key = { icon: Icon; command: Command | undefined };

// The Stream Deck Mini's six keys, left to right then top to bottom. Larger decks leave the rest blank.
export function deckLayout(session: Session): Key[] {
  const playing = session.phase === 'playing';
  const start: Key = { icon: { kind: 'start', again: playing }, command: { type: 'start' } };
  const next = GAMES[(GAMES.indexOf(session.game) + 1) % GAMES.length];
  const game: Key = { icon: { kind: 'game', next }, command: { type: 'select-game', game: next } };
  if (session.game === 'platformer') {
    const blank: Key = { icon: { kind: 'blank' }, command: undefined };
    return [start, { icon: { kind: 'stop' }, command: playing ? { type: 'stop' } : undefined }, game, blank, blank, blank];
  }
  if (session.game === 'cockpit') {
    // The deck sits between the two seats: the kids hand over the controls and sound the horn.
    const blank: Key = { icon: { kind: 'blank' }, command: undefined };
    return [
      start,
      { icon: { kind: 'swap', pilot: session.cockpit.pilot }, command: { type: 'cockpit-swap' } },
      { icon: { kind: 'horn' }, command: playing ? { type: 'cockpit-horn' } : undefined },
      blank, blank, game,
    ];
  }
  const { rain, owl, only } = session.firefly;
  // The colour key steps through each colour, then back to "any colour".
  const nextColour = only === null ? FIREFLY_COLOURS[0] : FIREFLY_COLOURS[FIREFLY_COLOURS.indexOf(only) + 1] ?? null;
  return [
    start,
    { icon: { kind: 'release' }, command: playing ? { type: 'firefly-release' } : undefined },
    { icon: { kind: 'rain', on: rain }, command: { type: 'firefly-rain', on: !rain } },
    { icon: { kind: 'owl', awake: owl }, command: { type: 'firefly-owl', on: !owl } },
    { icon: { kind: 'only', colour: only }, command: { type: 'firefly-only', colour: nextColour } },
    game,
  ];
}
