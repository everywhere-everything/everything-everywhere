// The narrator's fixed Dutch sentences. Only these may be sent to ElevenLabs (decision 52): they hold no
// names and nothing a child said. Sentences with a name are spoken by Piper on the Pi.
import type { FireflyColour, PartColour } from './protocol.ts';

const PART: Record<PartColour, string> = { red: 'rode', yellow: 'gele', green: 'groene', blue: 'blauwe' };
const FIREFLY: Record<FireflyColour, string> = { gold: 'gouden', blue: 'blauwe', pink: 'roze', green: 'groene' };

const perColour = <K extends string>(prefix: string, names: Record<K, string>, text: (name: string) => string) =>
  Object.fromEntries(Object.entries<string>(names).map(([key, name]) => [`${prefix}-${key}`, text(name)]));

export const PHRASES = {
  'cockpit-start': 'Drie, twee, één... lancering!',
  ...perColour('cockpit-loose', PART, name => `Het ${name} onderdeel zit los!`),
  ...perColour('cockpit-worn', PART, name => `Het ${name} onderdeel is versleten!`),
  'cockpit-pressure': 'De druk klopt niet! Draai aan de knop.',
  'cockpit-wrong': 'Oei! Het ruimteschip begint te slingeren!',
  'cockpit-fixed': 'Gerepareerd! Goed gedaan.',
  'cockpit-swap': 'Wissel van piloot!',
  'cockpit-docked': 'Aangemeerd bij het ruimtestation. Hoera!',
  'firefly-start': 'Vang de vuurvliegjes!',
  'firefly-owl-awake': 'Sst! De uil is wakker. Niet bewegen!',
  'firefly-owl-asleep': 'De uil slaapt weer.',
  'firefly-rain': 'Het begint te regenen.',
  ...perColour('firefly-only', FIREFLY, name => `Vang alleen de ${name} vuurvliegjes!`),
  'firefly-any': 'Alle kleuren mogen weer.',
  'firefly-full': 'De pot is vol! Wat een licht!',
  'voice-test': 'Hallo! Ik ben de verteller van de Machine Room.',
} as Record<string, string>;

export const isPhrase = (id: string): boolean => Object.hasOwn(PHRASES, id);

// A sentence with a player's name, which never goes to the cloud.
export const pilotSentence = (name: string) => `${name} bestuurt nu het ruimteschip.`;
