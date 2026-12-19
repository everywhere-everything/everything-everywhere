// The platformer's levels by number and name, so the director can offer a level to start from without loading the
// game. The levels themselves are in app/pages/tv/games/platformer/src/world.ts, and a test keeps the two lists the
// same length.
export const PLATFORMER_LEVELS: readonly { name: string }[] = [
  { name: 'The first platforms' },
  { name: 'Vacuum cleaners and swinging balls' },
  { name: 'The ball and three little men' },
  { name: 'Little men, holes and vacuum cleaners' },
  { name: 'The boss, the purple box and the little men' },
  { name: 'Three bosses' },
];

// A level number from 1, or 1 for anything that is not a level.
export const platformerLevelNumber = (value: unknown): number =>
  (Number.isInteger(value) ? Math.max(1, Math.min(PLATFORMER_LEVELS.length, value as number)) : 1);
