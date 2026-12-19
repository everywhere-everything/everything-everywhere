// The family's world (docs/proposals/world.md): one setting that every game and every screen takes on.
// A world is data only. The family or the parent fills it in; checkWorld keeps it within
// what the screens can show (readable colours, known fonts and shapes, short words) wherever it came from.
// The four game colours (red, yellow, green, blue parts; the fireflies' colours) are not part of a world:
// they match real buttons, lights and objects, so they stay the same everywhere.
import type { Game } from './protocol.ts';
import { MOTIFS, type Motif } from './motif.ts';
import { GAME_TITLES, type Language } from './i18n.ts';

// Worlds never use a serif font; a stored world with a type no longer listed takes the default.
export const TYPES = ['rounded', 'sturdy', 'typewriter'] as const;
export type Type = typeof TYPES[number];
export const SHAPES = ['wobbly', 'round', 'square'] as const;
export type Shape = typeof SHAPES[number];

// Font stacks start with what the Pi has (the URW base fonts), then what laptops and phones have.
export const FONT_STACKS: Record<Type, string> = {
  rounded: '"URW Gothic", "Century Gothic", "Avenir Next", system-ui, sans-serif',
  sturdy: '"Nimbus Sans", "Helvetica Neue", Arial, system-ui, sans-serif',
  typewriter: '"DejaVu Sans Mono", Menlo, Consolas, "Liberation Mono", monospace',
};
// Corners for panels, buttons and fields.
export const RADII: Record<Shape, { panel: string; button: string; field: string }> = {
  wobbly: { panel: '18px 14px 20px 12px', button: '16px 12px 18px 10px', field: '10px' },
  round: { panel: '22px', button: '999px', field: '14px' },
  square: { panel: '4px', button: '4px', field: '2px' },
};

export type Palette = { paper: string; ink: string; accent: string; sky: string };

// What things are called in this world, per game. The games themselves keep one name everywhere (`gameTitle`);
// only their things change. Shown to children and the parent, in the family's language where the world has one.
export const WORD_SLOTS = {
  cockpit: { craft: 'spacecraft', pilot: 'Pilot', repairer: 'Engineer', rings: 'rings', station: 'space station' },
  firefly: { critters: 'fireflies', jar: 'jar' },
  platformer: { gems: 'diamonds', flag: 'flag' },
} as const satisfies Partial<Record<Game, Record<string, string>>>;
// The same, in Dutch, for worlds that give no words of their own.
export const WORD_SLOTS_NL: Words = {
  cockpit: { craft: 'ruimteschip', pilot: 'Piloot', repairer: 'Monteur', rings: 'ringen', station: 'ruimtestation' },
  firefly: { critters: 'vuurvliegjes', jar: 'pot' },
  platformer: { gems: 'diamanten', flag: 'vlag' },
};
// Jamback has no things of its own to name yet.
export type Words = { [G in keyof typeof WORD_SLOTS]: { [K in keyof typeof WORD_SLOTS[G]]: string } };

// A world's name, kind and words in another language. The English ones are the world's own fields.
export type Translation = { name: string; theme: string; words: Words };
export type World = {
  id: string; name: string;
  // A few words for the kind of world: "space", "a mossy wood", "a candy-coloured town".
  theme: string;
  // What is true here, in a few sentences.
  lore: string;
  // What drifts through its sky, on page headers and screens.
  motif: Motif;
  palette: Palette; type: Type; shape: Shape;
  words: Words;
  // The family's real places as they are known in this world: the sofa is the Bridge.
  places: { place: string; as: string }[];
  by: 'built-in' | 'parent';
  // What the world is called and what its things are called in other languages, where it has them.
  translations?: Partial<Record<Language, Translation>>;
};
export type WorldSummary = Pick<World, 'id' | 'name' | 'theme' | 'motif' | 'by'>;

const HEX = /^#[0-9a-f]{6}$/i;
function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map(i => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
// WCAG contrast ratio, from 1 to 21.
export function contrast(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}
// Body text and buttons must stay readable for a child and a tired parent.
export const MIN_CONTRAST = 4.5;

const text = (value: unknown, max: number) => (typeof value === 'string' ? value.replace(/[\p{Cc}]+/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, max) : '');
// Checks a world from anywhere (the setup page, the database). Unreadable colour pairs
// fall back to the base world's, unknown fonts and shapes to its own, and missing words to the usual ones.
export function checkWorld(raw: unknown, base: World = BUILT_IN_WORLDS[0]): World | undefined {
  if (typeof raw !== 'object' || raw === null) return undefined;
  const world = raw as Record<string, unknown>;
  const id = text(world.id, 60);
  const name = text(world.name, 60);
  if (!/^[a-z0-9-]{1,60}$/.test(id) || !name) return undefined;
  const given = typeof world.palette === 'object' && world.palette !== null ? world.palette as Record<string, unknown> : {};
  const colour = (key: keyof Palette) => (typeof given[key] === 'string' && HEX.test(given[key] as string) ? (given[key] as string).toLowerCase() : base.palette[key]);
  let palette: Palette = { paper: colour('paper'), ink: colour('ink'), accent: colour('accent'), sky: colour('sky') };
  if (contrast(palette.paper, palette.ink) < MIN_CONTRAST) palette = { ...palette, paper: base.palette.paper, ink: base.palette.ink };
  // Buttons show the paper colour on the accent.
  if (contrast(palette.paper, palette.accent) < MIN_CONTRAST) palette = { ...palette, accent: palette.ink };
  // Page headers write in ink on the sky.
  if (contrast(palette.sky, palette.ink) < MIN_CONTRAST) palette = { ...palette, sky: palette.paper };
  const wordsGiven = typeof world.words === 'object' && world.words !== null ? world.words as Record<string, Record<string, unknown>> : {};
  const words = Object.fromEntries(Object.entries(WORD_SLOTS).map(([game, slots]) => [game, Object.fromEntries(Object.entries(slots).map(([slot, usual]) => {
    const value = text(wordsGiven[game]?.[slot], 30);
    return [slot, value || usual];
  }))])) as Words;
  const places = Array.isArray(world.places) ? world.places.slice(0, 20).flatMap(entry => {
    const item = typeof entry === 'object' && entry !== null ? entry as Record<string, unknown> : {};
    const place = text(item.place, 40);
    const as = text(item.as, 40);
    return place && as ? [{ place, as }] : [];
  }) : [];
  return {
    id, name, ...checkTranslations(world.translations),
    theme: text(world.theme, 60) || base.theme,
    lore: text(world.lore, 600),
    motif: MOTIFS.find(item => item === world.motif) ?? base.motif,
    palette,
    type: TYPES.find(item => item === world.type) ?? base.type,
    shape: SHAPES.find(item => item === world.shape) ?? base.shape,
    words, places,
    by: world.by === 'built-in' ? world.by : 'parent',
  };
}

// Translations from anywhere, kept to the languages and slots that exist; a translation without a name is dropped.
function checkTranslations(raw: unknown): { translations?: World['translations'] } {
  if (typeof raw !== 'object' || raw === null) return {};
  const found: NonNullable<World['translations']> = {};
  for (const language of Object.keys(WORD_SLOTS_BY_LANGUAGE) as Language[]) {
    const entry = (raw as Record<string, unknown>)[language];
    if (typeof entry !== 'object' || entry === null) continue;
    const given = entry as Record<string, unknown>;
    const name = text(given.name, 60);
    if (!name) continue;
    const wordsGiven = typeof given.words === 'object' && given.words !== null ? given.words as Record<string, Record<string, unknown>> : {};
    const usual = WORD_SLOTS_BY_LANGUAGE[language];
    const words = Object.fromEntries(Object.entries(usual).map(([game, slots]) => [game, Object.fromEntries(Object.entries(slots).map(([slot, fallback]) => [slot, text(wordsGiven[game]?.[slot], 30) || fallback]))])) as Words;
    found[language] = { name, theme: text(given.theme, 60), words };
  }
  return Object.keys(found).length ? { translations: found } : {};
}
const WORD_SLOTS_BY_LANGUAGE: Record<Language, Words> = { en: WORD_SLOTS as unknown as Words, nl: WORD_SLOTS_NL };

// A game's name. It is the same in every world, so children learn it: only the game's things change with the world.
export const gameTitle = (_world: World | undefined, game: Game, language: Language = 'en'): string => GAME_TITLES[language][game];

// The world as a family in this language sees it: its name, kind and words in that language, where it has them.
export function localised(world: World, language: Language): World {
  const translation = world.translations?.[language];
  if (!translation) return world;
  return { ...world, name: translation.name, theme: translation.theme || world.theme, words: translation.words };
}

export const summary = ({ id, name, theme, motif, by }: World): WorldSummary => ({ id, name, theme, motif, by });

// The CSS custom properties a page sets from the world; style sheets mix the rest from these.
export function worldStyle(world: World): Record<string, string> {
  const radii = RADII[world.shape];
  return {
    '--paper': world.palette.paper, '--ink': world.palette.ink, '--accent': world.palette.accent, '--sky': world.palette.sky,
    '--font': FONT_STACKS[world.type],
    '--radius-panel': radii.panel, '--radius-button': radii.button, '--radius-field': radii.field,
  };
}

// Dark paper asks the browser for dark form controls and scroll bars too.
export const isDark = (world: World) => luminance(world.palette.paper) < 0.18;

// Every page with a connection to the Pi wears the active world.
export function paintPage(world: World, root: HTMLElement = document.documentElement): void {
  for (const [name, value] of Object.entries(worldStyle(world))) root.style.setProperty(name, value);
  root.style.colorScheme = isDark(world) ? 'dark' : 'light';
  root.dataset.world = world.id;
}

const usualWords = (): Words => structuredClone(WORD_SLOTS) as Words;
const usualWordsNl = (): Words => structuredClone(WORD_SLOTS_NL);

// Worlds that ship with the platform, for families without an AI key and as starting points to copy.
export const BUILT_IN_WORLDS: World[] = [
  {
    id: 'star-harbour', name: 'The Star Harbour', theme: 'space', motif: 'stars', by: 'built-in',
    lore: 'A friendly harbour for small spacecraft at the edge of a quiet galaxy. Ships come and go between ringed planets, comets drift past, and the engines always need a little care.',
    palette: { paper: '#141a33', ink: '#f4efe1', accent: '#f2b33d', sky: '#0b1026' }, type: 'rounded', shape: 'round',
    words: {
      ...usualWords(),
      firefly: { critters: 'shooting stars', jar: 'jar' },
      platformer: { gems: 'crystals', flag: 'beacon' },
    },
    translations: { nl: { name: 'De Sterrenhaven', theme: 'ruimte', words: { ...usualWordsNl(), firefly: { critters: 'vallende sterren', jar: 'pot' }, platformer: { gems: 'kristallen', flag: 'baken' } } } },
    places: [],
  },
  {
    id: 'mossbeard-wood', name: 'Mossbeard Wood', theme: 'nature', motif: 'leaves', by: 'built-in',
    lore: 'An old wood with a hill in the middle, a stream, mossy stones and a treehouse village. Animals help out, the weather changes quickly, and fireflies come out at dusk.',
    palette: { paper: '#eef1df', ink: '#22301f', accent: '#3d6f38', sky: '#a9cfe0' }, type: 'rounded', shape: 'wobbly',
    words: {
      cockpit: { craft: 'hot-air balloon', pilot: 'Pilot', repairer: 'Engineer', rings: 'clouds', station: 'treehouse' },
      firefly: { critters: 'fireflies', jar: 'jar' },
      platformer: { gems: 'acorns', flag: 'nest' },
    },
    translations: { nl: { name: 'Mosbaardbos', theme: 'natuur', words: {
      cockpit: { craft: 'luchtballon', pilot: 'Piloot', repairer: 'Monteur', rings: 'wolken', station: 'boomhut' },
      firefly: { critters: 'vuurvliegjes', jar: 'pot' },
      platformer: { gems: 'eikels', flag: 'nest' },
    } } },
    places: [],
  },
  {
    id: 'paintbox-town', name: 'Paintbox Town', theme: 'bright and colourful', motif: 'confetti', by: 'built-in',
    lore: 'A town where everything is freshly painted: candy-striped houses, rainbow bridges and puddles of colour. The townsfolk love a parade and something is always being repainted.',
    palette: { paper: '#fff8ec', ink: '#2a1f3d', accent: '#c42f69', sky: '#ffd75e' }, type: 'rounded', shape: 'round',
    words: {
      cockpit: { craft: 'paint plane', pilot: 'Pilot', repairer: 'Engineer', rings: 'rainbows', station: 'Paint Palace' },
      firefly: { critters: 'bubbles', jar: 'jar' },
      platformer: { gems: 'stars', flag: 'flag' },
    },
    translations: { nl: { name: 'Verfdoosstad', theme: 'vrolijk en kleurrijk', words: {
      cockpit: { craft: 'verfvliegtuig', pilot: 'Piloot', repairer: 'Monteur', rings: 'regenbogen', station: 'Verfpaleis' },
      firefly: { critters: 'bellen', jar: 'pot' },
      platformer: { gems: 'sterren', flag: 'vlag' },
    } } },
    places: [],
  },
  {
    id: 'ember-isle', name: 'Ember Isle', theme: 'danger: a volcano island', motif: 'embers', by: 'built-in',
    lore: 'A warm island around a grumbling volcano. Lava glows in the cracks, steam hisses, and brave explorers hop over hot stones. Exciting, never frightening: the volcano is grumpy, not cruel.',
    palette: { paper: '#2b1d18', ink: '#f6e7d3', accent: '#ff8a3d', sky: '#4a1e12' }, type: 'sturdy', shape: 'square',
    words: {
      cockpit: { craft: 'glider', pilot: 'Pilot', repairer: 'Engineer', rings: 'smoke rings', station: 'the far harbour' },
      firefly: { critters: 'sparks', jar: 'jar' },
      platformer: { gems: 'crystals', flag: 'flag' },
    },
    translations: { nl: { name: 'Vuureiland', theme: 'gevaar: een vulkaaneiland', words: {
      cockpit: { craft: 'zweefvliegtuig', pilot: 'Piloot', repairer: 'Monteur', rings: 'rookringen', station: 'de verre haven' },
      firefly: { critters: 'vonken', jar: 'pot' },
      platformer: { gems: 'kristallen', flag: 'vlag' },
    } } },
    places: [],
  },
  {
    id: 'christmas-village', name: 'The Christmas Village', theme: 'Christmas: a snowy village', motif: 'snow', by: 'built-in',
    lore: 'A snowy village with lit windows, a Christmas tree in the square and a sleigh waiting at the edge of town. Elves mend things, presents get lost and found, and the snow never stops falling.',
    palette: { paper: '#16372a', ink: '#fbf3e0', accent: '#ff7a6b', sky: '#0e2a21' }, type: 'rounded', shape: 'round',
    words: {
      cockpit: { craft: 'sleigh', pilot: 'Pilot', repairer: 'Elf', rings: 'wreaths', station: 'the North Pole' },
      firefly: { critters: 'snowflakes', jar: 'jar' },
      platformer: { gems: 'presents', flag: 'Christmas tree' },
    },
    translations: { nl: { name: 'Het Kerstdorp', theme: 'kerst: een besneeuwd dorp', words: {
      cockpit: { craft: 'slee', pilot: 'Piloot', repairer: 'Kerstelf', rings: 'kransen', station: 'de Noordpool' },
      firefly: { critters: 'sneeuwvlokken', jar: 'pot' },
      platformer: { gems: 'cadeautjes', flag: 'kerstboom' },
    } } },
    places: [],
  },
];

export const DEFAULT_WORLD = BUILT_IN_WORLDS[0];
