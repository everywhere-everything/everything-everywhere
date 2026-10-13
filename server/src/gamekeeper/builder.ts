// The world builder: turns what the family imagines ("a world under the sea where the fish run a bakery")
// into a world for the shelf: a name, what is true there, colours, letters, corners, what each game's things
// are called and what the home's places become. It writes data only; checkWorld keeps it readable and within
// what the screens can show, and the parent decides whether to go there.
import { SHAPES, TYPES, WORD_SLOTS, checkWorld, type World } from '../../../shared/worlds.ts';
import { MOTIFS } from '../../../shared/motif.ts';
import type { Place } from '../../../shared/capabilities.ts';
import type { Store } from '../store.ts';
import { pickProvider } from './budget.ts';
import type { Provider } from './provider.ts';

export const BUILDER_SYSTEM = `You are the world builder of the Machine Room, a family game room where children play games on the TV \
together. Every game takes place in the family's world, and every screen wears its look. The family tells you what they imagine; \
you make it into a world:
- A short, original name and a few words for the kind of world.
- What is true there, in two to four sentences, for the storyteller: places, creatures, weather, what can happen. Playful and warm; \
exciting is fine, frightening is not. Keep the children's own ideas, even odd ones, and make them work.
- Colours: paper (the background), ink (text and lines), accent (buttons) and sky (page headers), as #rrggbb. Ink must be easy to read \
on paper and on sky, and paper on accent. Dark worlds can have dark paper and light ink.
- Letters (rounded, storybook, sturdy or typewriter) and corners (wobbly, round or square) that suit the world.
- What each game's things are called in this world: the games stay the same, only the names change (a spacecraft can become a \
hot-air balloon, fireflies can become bubbles).
- A new name in this world for each of the family's places, if there are any.
- A motif: what drifts through its sky on every screen (stars, leaves, bubbles, embers, confetti or snow).
Invent your own; never use characters, places, names or brands from existing books, films, games or toys. Never use anyone's name. \
Write in English, and also give the world's name, kind and the names of the games' things in Dutch, which is the family's language \
at home. Explain your choices to the parent in one or two sentences.`;

const words = Object.fromEntries(Object.entries(WORD_SLOTS).map(([game, slots]) => [game, {
  type: 'object', additionalProperties: false, required: Object.keys(slots),
  properties: Object.fromEntries(Object.entries(slots).map(([slot, usual]) => [slot, { type: 'string', description: `Usually "${usual}".` }])),
}]));
const COLOUR = { type: 'string', description: 'A colour as #rrggbb.' };
const SCHEMA = {
  type: 'object', additionalProperties: false,
  required: ['name', 'theme', 'lore', 'motif', 'palette', 'type', 'shape', 'words', 'places', 'translations', 'why'],
  properties: {
    name: { type: 'string' }, theme: { type: 'string' }, lore: { type: 'string' }, motif: { type: 'string', enum: [...MOTIFS] },
    palette: { type: 'object', additionalProperties: false, required: ['paper', 'ink', 'accent', 'sky'], properties: { paper: COLOUR, ink: COLOUR, accent: COLOUR, sky: COLOUR } },
    type: { type: 'string', enum: [...TYPES] },
    shape: { type: 'string', enum: [...SHAPES] },
    words: { type: 'object', additionalProperties: false, required: Object.keys(WORD_SLOTS), properties: words },
    places: {
      type: 'array', description: 'One entry per place in the home that was given; empty when none were.',
      items: { type: 'object', additionalProperties: false, required: ['place', 'as'], properties: { place: { type: 'string' }, as: { type: 'string' } } },
    },
    translations: {
      type: 'object', additionalProperties: false, required: ['nl'],
      properties: {
        nl: {
          type: 'object', additionalProperties: false, required: ['name', 'theme', 'words'],
          properties: { name: { type: 'string' }, theme: { type: 'string' }, words: { type: 'object', additionalProperties: false, required: Object.keys(WORD_SLOTS), properties: words } },
        },
      },
    },
    why: { type: 'string' },
  },
};

export type Built = { world: World; why: string };
export type WorldBuilder = { build: (brief: string, from?: World) => Promise<Built> };

const slug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'world';

export function createWorldBuilder({ store, providers, places, ages, note }: {
  store: Store; providers: { claude: Provider; openai: Provider };
  // The home's places from the inventory, and the children's ages from the story setup; never names.
  places: () => Place[]; ages: () => string;
  note: (message: string) => void;
}): WorldBuilder {
  return {
    async build(brief, from) {
      const pick = pickProvider(store, providers);
      if ('refusal' in pick) throw new Error(pick.refusal === 'budget' ? "today's AI budget is spent" : 'no AI key on the setup page');
      const home = places();
      const prompt = `The children are ${ages() || 'young'}.
Places in the home: ${home.length ? home.map(place => `"${place.name}"${place.note ? ` (${place.note})` : ''}`).join(', ') : 'none named'}.
${from ? `Start from this world and change what the family asks: ${JSON.stringify({ name: from.name, theme: from.theme, lore: from.lore, motif: from.motif, palette: from.palette, type: from.type, shape: from.shape, words: from.words, places: from.places })}\n` : ''}
The family imagines: ${brief.slice(0, 1200) || 'surprise us with a cheerful world'}`;
      const result = await pick.provider.json({ layer: 2, system: BUILDER_SYSTEM, prompt, schema: SCHEMA, name: 'world', purpose: 'design' });
      for (const call of result.usage) store.recordUsage(call);
      const value = result.value as Record<string, unknown> | null;
      if (!value) throw new Error('the world builder gave no world');
      // Checked like any world: unreadable colours fall back, unknown fonts and shapes too, places only for real ones.
      const known = new Set(home.map(place => place.name));
      const places_ = Array.isArray(value.places) ? value.places.filter(item => known.has((item as { place?: string })?.place ?? '')) : [];
      const world = checkWorld({ ...value, places: places_, id: `${slug(String(value.name ?? ''))}-${Date.now().toString(36)}`, by: 'builder' });
      if (!world) throw new Error('the world builder\'s world could not be used');
      store.set('worlds', [...(store.get('worlds') ?? []), world].slice(-30));
      note(`World builder made "${world.name}"`);
      return { world, why: String(value.why ?? '').slice(0, 400) };
    },
  };
}
