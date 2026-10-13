import { FIREFLY_COLOURS, GAMES } from '../../shared/protocol.ts';
import type { PartColour } from '../../shared/protocol.ts';
import type { Command, Session } from '../../shared/protocol.ts';
import type { Icon } from './deck-icons.ts';
import { currentPart, rgb } from '../../shared/preflight.ts';

export type Key = { icon: Icon; command: Command | undefined };

// The Stream Deck Mini's six keys, left to right then top to bottom. Larger decks leave the rest blank.
// `colour-panel` turns the cockpit's deck into the repairer's four colour buttons (see shared/binding.ts).
// `stepMs` is how long the preflight's current step has been showing.
export function deckLayout(session: Session, mode: 'controls' | 'colour-panel' = 'controls', stepMs = 0): Key[] {
  if (session.phase === 'preflight') return preflightKeys(session, stepMs);
  const playing = session.phase === 'playing';
  const start: Key = { icon: { kind: 'start', again: playing }, command: { type: 'start' } };
  const next = GAMES[(GAMES.indexOf(session.game) + 1) % GAMES.length];
  const game: Key = { icon: { kind: 'game', next }, command: { type: 'select-game', game: next } };
  if (session.game === 'platformer') {
    const blank: Key = { icon: { kind: 'blank' }, command: undefined };
    return [start, { icon: { kind: 'stop' }, command: playing ? { type: 'stop' } : undefined }, game, blank, blank, blank];
  }
  if (session.game === 'cockpit' && mode === 'colour-panel') {
    const colour = (value: PartColour): Key => ({ icon: { kind: 'colour', colour: value }, command: playing ? { type: 'cockpit-repair', action: { kind: 'tighten', colour: value } } : undefined });
    return [colour('red'), colour('yellow'), colour('green'), colour('blue'), { icon: { kind: 'swap', pilot: session.cockpit.pilot }, command: { type: 'cockpit-swap' } }, start];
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

// The preflight's spark lights the keys one after another in the world's accent colour, then they glow softly
// until the finale lights them all. No key does anything meanwhile: the parent skips from the director.
const PREFLIGHT_KEYS = 6;
function preflightKeys(session: Session, stepMs: number): Key[] {
  const preflight = session.preflight!;
  const colour = rgb(session.world.palette.accent);
  const part = currentPart(preflight);
  const reached = preflight.steps.findIndex(step => step.part === 'stream-deck') <= preflight.step;
  const glow = (level: number): Key => ({ icon: level ? { kind: 'glow', colour, level } : { kind: 'blank' }, command: undefined });
  if (part === 'finale') return Array.from({ length: PREFLIGHT_KEYS }, () => glow(4));
  if (part === 'stream-deck') {
    const step = preflight.steps[preflight.step];
    const lit = Math.floor((stepMs / step.ms) * (PREFLIGHT_KEYS + 1));
    return Array.from({ length: PREFLIGHT_KEYS }, (_, i) => glow(i < lit ? 4 : i === lit ? 2 : 0));
  }
  return Array.from({ length: PREFLIGHT_KEYS }, () => glow(reached ? 1 : 0));
}
