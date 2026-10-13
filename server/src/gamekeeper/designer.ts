// The game designer: before play, it reads what the family has (devices, places), the children's ages,
// how many are playing and the story so far, and composes a game plan from the existing game modules:
// the game, its settings, the storyteller's levers, a premise, an art brief and a setup checklist that uses
// the family's own places. It never writes code; its plan is checked against the module like any other,
// and waits for the parent to use it, which hands it to the storyteller and the art director.
import { GAME_TITLES } from '../../../shared/protocol.ts';
import { MANIFESTS } from '../../../shared/capabilities.ts';
import type { Connected, Inventory } from '../../../shared/capabilities.ts';
import { bindCockpit } from '../../../shared/binding.ts';
import { MODULES, checkPlan, type GamePlan } from '../../../shared/plans.ts';
import { describeWorld, type World } from '../../../shared/worlds.ts';
import type { Store } from '../store.ts';
import { pickProvider } from './budget.ts';
import type { Provider } from './provider.ts';

export const DESIGNER_SYSTEM = `You are the game designer of the Machine Room, a family game room: a Raspberry Pi runs games on the TV, \
and the family adds whatever devices and places they have. You compose one game plan for tonight from the existing games and their \
settings; you never invent new game rules or code. Design for the room as it is:
- Choose the game and settings that fit the children's ages, the number of players, the time, the mood the parent asks for, \
and the devices actually here now (a plan the kit cannot play is a bad plan).
- Make the room part of the game: use the family's named places in the setup checklist (where each player sits or stands, \
what each place becomes in the story).
- Everything happens in the family's world: use its names for things and places in the premise, the art brief and the checklist.
- Write a short story premise for the storyteller and an art brief for the art director (mood, time of day, weather, music feel).
- Keep it gentle and playful for young children, never scary; invent your own characters and places, never existing ones; never use names.
- Explain your choice to the parent in two sentences.`;

const LEVERS = [...new Set(Object.values(MODULES).flatMap(module => [...module.levers]))];
const SCHEMA = {
  type: 'object', additionalProperties: false,
  required: ['game', 'title', 'summary', 'parameters', 'levers', 'premise', 'artBrief', 'checklist', 'why'],
  properties: {
    game: { type: 'string', enum: Object.keys(MODULES) },
    title: { type: 'string', description: 'A short title for the plan, in English.' },
    summary: { type: 'string', description: 'One or two sentences for the parent, in English.' },
    parameters: {
      type: 'object', additionalProperties: false, required: ['goal', 'seconds', 'faultGapMin', 'faultGapMax', 'faults'],
      description: 'The game\'s settings. Firefly Jar uses goal only; the cockpit uses seconds (the length of the flight), the two gaps and faults; the platformer none (give any values).',
      properties: {
        goal: { type: 'integer' }, seconds: { type: 'integer' }, faultGapMin: { type: 'integer' }, faultGapMax: { type: 'integer' },
        faults: { type: 'array', items: { type: 'string', enum: ['loose', 'worn', 'pressure', 'fetch'] } },
      },
    },
    levers: { type: 'array', items: { type: 'string', enum: LEVERS }, description: 'The storyteller levers allowed in this plan.' },
    premise: { type: 'string', description: 'For the storyteller, in English: the situation the story starts from.' },
    artBrief: { type: 'string', description: 'For the art director, in English: mood, time of day, weather, music feel.' },
    checklist: { type: 'array', items: { type: 'string' }, description: 'Two to six setup steps for the parent, in English.' },
    why: { type: 'string', description: 'For the parent, in English: why this plan fits tonight.' },
  },
};

export type Design = { plan: GamePlan; why: string };
export type Designer = { design: (brief: string) => Promise<Design> };

// What the designer is told about the family. Names are never included: only how many are playing.
export function describeHome({ inventory, connected, players, ages, summary, world }: {
  inventory: Inventory; connected: Connected; players: number; ages: string; summary: string; world: World;
}): string {
  const devices = Object.entries(MANIFESTS).flatMap(([kind, manifest]) => {
    const item = inventory.items.find(entry => entry.kind === kind);
    const here = manifest.detected === 'declared' ? (item?.count ? 'the family has one' : 0) : connected[kind as keyof Connected] ?? 0;
    if (kind === 'parent' || (!here && !item?.note)) return [];
    return [`- ${manifest.name}: ${typeof here === 'string' ? here : `here now ${here}`}${item?.note ? ` (${item.note})` : ''}`];
  });
  const places = inventory.places.map(place => `- ${place.name}${place.note ? `: ${place.note}` : ''}`);
  const cast = bindCockpit(inventory, connected).map(item => `${item.role} ${item.capability}: ${item.kind ?? 'nothing'}`).join('; ');
  const modules = Object.values(MODULES).map(module => `- ${module.game} (${module.title}): ${module.summary} Settings: ${
    module.parameters.map(spec => (spec.kind === 'number' ? `${spec.name} ${spec.min}-${spec.max} (default ${spec.default})` : `${spec.name} any of ${spec.options.join('/')}`)).join(', ') || 'none'
  }. Storyteller levers: ${module.levers.join(', ') || 'none'}.`);
  return `Players tonight: ${players || 'unknown'}; the children are ${ages}.
Devices:
${devices.join('\n') || '- only the TV and the Pi'}
Places in the home:
${places.join('\n') || '- none named'}
With what is here now, the cockpit would cast as: ${cast}. A parent at the director can stand in for missing pieces.
Games:
${modules.join('\n')}
The story so far: ${summary || '(no campaign yet)'}
${describeWorld(world)}`;
}

export function createDesigner({ store, providers, home, note }: {
  store: Store; providers: { claude: Provider; openai: Provider };
  home: () => Parameters<typeof describeHome>[0];
  note: (message: string) => void;
}): Designer {
  return {
    async design(brief) {
      const pick = pickProvider(store, providers);
      if ('refusal' in pick) throw new Error(pick.refusal === 'budget' ? "today's AI budget is spent" : 'no AI key on the setup page');
      const prompt = `${describeHome(home())}

The parent asks: ${brief.slice(0, 600) || 'a good game for tonight'}`;
      const result = await pick.provider.json({ layer: 2, system: DESIGNER_SYSTEM, prompt, schema: SCHEMA, name: 'design', purpose: 'design' });
      for (const call of result.usage) store.recordUsage(call);
      const value = result.value as Record<string, unknown> | null;
      if (!value) throw new Error('the designer gave no plan');
      // Checked like any plan: settings outside the game's limits are clamped, unknown levers dropped.
      const plan = checkPlan({
        ...value, id: `designed-${Date.now().toString(36)}`, by: 'designer',
        story: { premise: value.premise, artBrief: value.artBrief },
      });
      if (!plan) throw new Error('the designer\'s plan did not fit any game');
      const why = String(value.why ?? '').slice(0, 400);
      store.set('plans', [...(store.get('plans') ?? []), plan].slice(-50));
      note(`Game designer proposed "${plan.title}" (${GAME_TITLES[plan.game]})`);
      return { plan, why };
    },
  };
}
