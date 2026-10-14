// Madscan (docs/game-modes/madscan.md): a searcher walks the house with a phone's camera, and only the sitter at the
// TV sees the virtual eggs on the printed cards. This keeps what everyone agrees on; the TV reads the cards.
import type { Seat } from './protocol.ts';
import { CARD_COUNT, centre, side, type SeenCard } from './card-geometry.ts';

export const EGGS = ['golden', 'striped', 'spotted', 'starry', 'rainbow', 'silver'] as const;
export type Egg = typeof EGGS[number];
// A virtual egg sits on one printed card. The parent places them once; they stay until moved.
export type Placement = { card: number; egg: Egg };
// The phone's camera may be shown on the TV only after a parent allows it on the setup page (decision 91).
export type CameraPermission = 'allowed' | 'not-allowed';
export type GrabOutcome = 'found' | 'nothing';
export const MAX_OUT_OF_BOUNDS = 8;
export const MAX_PLACE_NAME = 30;
export type MadscanDirection = {
  camera: CameraPermission;
  // Rooms the searcher must not take the camera into, named by a parent and shown in the rules.
  outOfBounds: string[];
  placements: Placement[];
  // The seat whose phone searches; the other player sits at the TV.
  searcher: Seat;
  // Cards whose eggs were found this round.
  found: number[];
  // `grabs` grows with each press of "Grab!"; `grab` is what the TV made of the latest one.
  grabs: number;
  grab: { n: number; outcome: GrabOutcome } | null;
  // `swaps` grows each time the director asks the players to swap places.
  swaps: number;
};

export function freshMadscan(): MadscanDirection {
  return { camera: 'not-allowed', outOfBounds: [], placements: [], searcher: 'left', found: [], grabs: 0, grab: null, swaps: 0 };
}

// A new round keeps the parent's settings and the eggs where they are, and forgets what was found.
export const newRound = (madscan: MadscanDirection): MadscanDirection => ({ ...madscan, found: [], grabs: 0, grab: null });

export function place(madscan: MadscanDirection, card: number, egg: Egg | null): MadscanDirection {
  const others = madscan.placements.filter(placement => placement.card !== card);
  const placements = egg ? [...others, { card, egg }].sort((a, b) => a.card - b.card) : others;
  return { ...madscan, placements, found: madscan.found.filter(found => placements.some(placement => placement.card === found)) };
}

export function markFound(madscan: MadscanDirection, card: number): MadscanDirection {
  if (madscan.found.includes(card) || !madscan.placements.some(placement => placement.card === card)) return madscan;
  return { ...madscan, found: [...madscan.found, card] };
}

export const allFound = (madscan: MadscanDirection) => madscan.placements.length > 0 && madscan.placements.every(placement => madscan.found.includes(placement.card));

// The searcher grabs what is near the middle of the picture and close enough that its card looks big.
const NEAR_MIDDLE = 0.25;
const CLOSE_ENOUGH = 0.1;
export function grabTarget(seen: SeenCard[], width: number, height: number, madscan: MadscanDirection): number | undefined {
  const waiting = (card: number) => madscan.placements.some(placement => placement.card === card) && !madscan.found.includes(card);
  const offMiddle = (card: SeenCard) => Math.hypot(centre(card).x - width / 2, centre(card).y - height / 2);
  return seen
    .filter(card => waiting(card.card) && offMiddle(card) <= NEAR_MIDDLE * width && side(card) >= CLOSE_ENOUGH * width)
    .sort((a, b) => offMiddle(a) - offMiddle(b))[0]?.card;
}

export const isCard = (value: unknown): value is number => Number.isInteger(value) && (value as number) >= 1 && (value as number) <= CARD_COUNT;
export const isEgg = (value: unknown): value is Egg => EGGS.includes(value as Egg);

// A room's name as a parent typed it: short, on one line.
export function placeName(value: unknown): string {
  return typeof value === 'string' ? value.replace(/[\p{C}\s]+/gu, ' ').trim().slice(0, MAX_PLACE_NAME).trim() : '';
}

// The parent's settings, as saved in the database or sent from the setup page. Anything odd is dropped.
export function parseOutOfBounds(raw: unknown): string[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const names = raw.map(placeName).filter(Boolean);
  return names.filter((name, i) => names.findIndex(other => other.toLowerCase() === name.toLowerCase()) === i).slice(0, MAX_OUT_OF_BOUNDS);
}

export function parsePlacements(raw: unknown): Placement[] {
  if (!Array.isArray(raw)) return [];
  const placements: Placement[] = [];
  for (const item of raw.slice(0, CARD_COUNT)) {
    const entry = item as Record<string, unknown> | null;
    if (isCard(entry?.card) && isEgg(entry?.egg) && !placements.some(placement => placement.card === entry.card)) placements.push({ card: entry.card, egg: entry.egg });
  }
  return placements.sort((a, b) => a.card - b.card);
}

// What is kept between restarts: the permission, the rooms out of bounds and where the eggs are.
export const savedMadscan = (madscan: MadscanDirection) => ({ camera: madscan.camera, outOfBounds: madscan.outOfBounds, placements: madscan.placements });
export function restoreMadscan(raw: unknown): MadscanDirection {
  const saved = raw as Record<string, unknown> | null | undefined;
  return {
    ...freshMadscan(),
    camera: saved?.camera === 'allowed' ? 'allowed' : 'not-allowed',
    outOfBounds: parseOutOfBounds(saved?.outOfBounds) ?? [],
    placements: parsePlacements(saved?.placements),
  };
}
