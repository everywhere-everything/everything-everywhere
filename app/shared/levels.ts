// The cockpit's ladder of levels (decision 104): each level is a set of settings with at most one new thing,
// and docking safely opens the next. A crash or a blown engine means trying the same level again.
// The levels and their numbers are the model's design; the ladder itself was the user's choice.
import type { FaultKind } from './protocol.ts';
import type { Language } from './i18n.ts';

// Everything a flight can be set up with: by a level, or by a game plan (app/shared/plans.ts).
// `fuse` is seconds before an open fault blows up the engine: `quick` for the code and the pressure,
// `search` for the camera jobs. `asteroidGap` is seconds between asteroids.
export type CockpitSettings = {
  seconds: number; faultGap: { min: number; max: number }; faults: FaultKind[];
  fuse: { quick: number; search: number }; codeLength: number; asteroidGap: number;
};

export type CockpitLevel = { name: Record<Language, string>; news: Record<Language, string>; settings: CockpitSettings };

export const COCKPIT_LEVELS: CockpitLevel[] = [
  {
    name: { en: 'Lift-off', nl: 'Lancering' },
    news: { en: 'Only reset codes break: four digits, 20 seconds each.', nl: 'Alleen resetcodes gaan kapot: vier cijfers, 20 seconden per keer.' },
    settings: { seconds: 90, faultGap: { min: 15, max: 25 }, faults: ['loose'], fuse: { quick: 20, search: 30 }, codeLength: 4, asteroidGap: 8 },
  },
  {
    name: { en: 'Under pressure', nl: 'Onder druk' },
    news: { en: 'New: the pressure dial.', nl: 'Nieuw: de drukknop.' },
    settings: { seconds: 90, faultGap: { min: 15, max: 25 }, faults: ['loose', 'pressure'], fuse: { quick: 20, search: 30 }, codeLength: 4, asteroidGap: 7 },
  },
  {
    name: { en: 'Spare parts', nl: 'Reserveonderdelen' },
    news: { en: 'New: worn parts. Show the camera the right colour. Codes have five digits, 15 seconds each.', nl: 'Nieuw: versleten onderdelen. Laat de camera de goede kleur zien. Codes hebben vijf cijfers, 15 seconden per keer.' },
    settings: { seconds: 120, faultGap: { min: 15, max: 25 }, faults: ['loose', 'pressure', 'worn'], fuse: { quick: 15, search: 30 }, codeLength: 5, asteroidGap: 6 },
  },
  {
    name: { en: 'Asteroid field', nl: 'Asteroïdenveld' },
    news: { en: 'More asteroids, and breakdowns come sooner.', nl: 'Meer asteroïden, en het gaat sneller kapot.' },
    settings: { seconds: 120, faultGap: { min: 12, max: 22 }, faults: ['loose', 'pressure', 'worn'], fuse: { quick: 15, search: 30 }, codeLength: 5, asteroidGap: 4 },
  },
  {
    name: { en: 'Treasure hunt', nl: 'Speurtocht' },
    news: { en: 'New: find an object in the house and show it to the camera.', nl: 'Nieuw: zoek een voorwerp in huis en laat het aan de camera zien.' },
    settings: { seconds: 120, faultGap: { min: 15, max: 25 }, faults: ['loose', 'pressure', 'worn', 'fetch'], fuse: { quick: 15, search: 30 }, codeLength: 5, asteroidGap: 5 },
  },
  {
    name: { en: 'Ace pilots', nl: 'Topvliegers' },
    news: { en: 'Six-digit codes, shorter fuses, and asteroids everywhere.', nl: 'Codes van zes cijfers, kortere lonten en overal asteroïden.' },
    settings: { seconds: 120, faultGap: { min: 10, max: 18 }, faults: ['loose', 'pressure', 'worn', 'fetch'], fuse: { quick: 12, search: 25 }, codeLength: 6, asteroidGap: 4 },
  },
];

export const MAX_LEVEL = COCKPIT_LEVELS.length;
// Levels are numbered from 1; anything out of range is the nearest real level.
export const levelNumber = (value: unknown): number => (Number.isInteger(value) ? Math.max(1, Math.min(MAX_LEVEL, value as number)) : 1);
export const cockpitLevel = (number: number): CockpitLevel => COCKPIT_LEVELS[levelNumber(number) - 1];
