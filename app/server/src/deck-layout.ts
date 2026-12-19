import { BAND_SLOTS, FIREFLY_COLOURS, GAMES } from '#shared/protocol.ts';
import type { PartColour } from '#shared/protocol.ts';
import type { Command, Session } from '#shared/protocol.ts';
import type { Icon } from './deck-icons.ts';
import { currentPart, rgb } from '#shared/preflight.ts';
import type { DeckKey, DeckPicture } from '#shared/lab.ts';

export type Key = { icon: Icon; command: Command | undefined };

// The Stream Deck Mini's six keys, left to right then top to bottom. Larger decks leave the rest blank.
// `colour-panel` turns the cockpit's deck into the repairer's four colour buttons (see app/devices/binding.ts).
// `stepMs` is how long the preflight's current step has been showing.
export function deckLayout(session: Session, mode: 'controls' | 'colour-panel' = 'controls', stepMs = 0): Key[] {
  if (session.phase === 'preflight') return preflightKeys(session, stepMs);
  // In the lab each key shows what the Dev lab page set, and a press is only reported.
  if (session.lab?.experiment === 'stream-deck') return session.lab.deck.keys.map(key => ({ icon: labIcon(key), command: undefined }));
  const playing = session.phase === 'playing';
  const start: Key = { icon: { kind: 'start', again: playing }, command: { type: 'start' } };
  const next = GAMES[(GAMES.indexOf(session.game) + 1) % GAMES.length];
  const game: Key = { icon: { kind: 'game', next }, command: { type: 'select-game', game: next } };
  if (session.game === 'platformer') {
    const blank: Key = { icon: { kind: 'blank' }, command: undefined };
    return [start, { icon: { kind: 'stop' }, command: playing ? { type: 'stop' } : undefined }, game, blank, blank, blank];
  }
  if (session.game === 'madscan') {
    // The players swap places between rounds: the other seat's phone becomes the searcher's.
    const blank: Key = { icon: { kind: 'blank' }, command: undefined };
    return [start, { icon: { kind: 'swap', pilot: session.madscan.searcher }, command: { type: 'madscan-swap' } }, blank, blank, blank, game];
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
  if (session.game === 'jamback') {
    // While the song plays, each key is one member of the band: press to let it play or rest.
    if (!playing) {
      const blank: Key = { icon: { kind: 'blank' }, command: undefined };
      return [start, blank, blank, blank, blank, game];
    }
    const { slots, things, colour } = session.jamback;
    return BAND_SLOTS.map(slot => {
      const row = slot === 'thing-1' || slot === 'thing-2' ? things[slot] : null;
      const thing = row?.find(step => step !== 'rest') ?? null;
      return {
        icon: { kind: 'band', slot, state: slots[slot], colour, thing, steps: row?.length ?? 0 },
        command: { type: 'jamback-slot', slot, state: slots[slot] === 'on' ? 'off' : 'on' },
      };
    });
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

// The preflight lights the keys one after another in the world's accent colour while the rest of the room wakes
// up, then the finale lights them all. No key does anything meanwhile: the parent skips from the director.
const PREFLIGHT_KEYS = 6;
function preflightKeys(session: Session, stepMs: number): Key[] {
  const preflight = session.preflight!;
  const colour = rgb(session.world.palette.accent);
  const glow = (level: number): Key => ({ icon: level ? { kind: 'glow', colour, level } : { kind: 'blank' }, command: undefined });
  if (currentPart(preflight) === 'finale') return Array.from({ length: PREFLIGHT_KEYS }, () => glow(4));
  const lit = Math.floor((stepMs / preflight.steps[preflight.step].ms) * (PREFLIGHT_KEYS + 1));
  return Array.from({ length: PREFLIGHT_KEYS }, (_, i) => glow(i < lit ? 4 : i === lit ? 2 : 0));
}

const PICTURES: Record<DeckPicture, Icon> = {
  start: { kind: 'start', again: false }, stop: { kind: 'stop' }, horn: { kind: 'horn' }, release: { kind: 'release' },
  rain: { kind: 'rain', on: true }, owl: { kind: 'owl', awake: true }, swap: { kind: 'swap', pilot: 'left' },
  rocket: { kind: 'game', next: 'cockpit' }, jar: { kind: 'game', next: 'firefly' }, box: { kind: 'game', next: 'jamback' }, flag: { kind: 'game', next: 'platformer' },
};
function labIcon(key: DeckKey): Icon {
  if (key.kind === 'fill') return { kind: 'fill', colour: rgb(key.colour) };
  return key.kind === 'picture' ? PICTURES[key.picture] : { kind: 'blank' };
}
