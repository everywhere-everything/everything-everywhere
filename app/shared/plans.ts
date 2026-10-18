// Game plans (docs/proposals/mix-and-match.md, step 3): a whole session described as data, so a parent or the
// coming game designer can compose one without writing code. A plan picks a game module, sets its parameters
// within the module's limits, says which levers the storyteller may pull, and gives a story premise, an art
// brief and a setup checklist. The module catalogue below is the only place parameters are defined.
import { COCKPIT_ROLES, type Role } from './binding.ts';
import { GAMES, type Game } from './protocol.ts';

export type ParameterSpec =
  | { name: string; label: string; kind: 'number'; min: number; max: number; default: number }
  | { name: string; label: string; kind: 'set'; options: readonly string[]; default: readonly string[] };
export type Parameters = Record<string, number | string[]>;

export type Module = { game: Game; title: string; summary: string; roles: Role[]; parameters: ParameterSpec[]; levers: readonly string[] };

const player = (id: string, name: string): Role => ({
  id, name, needs: [
    { capability: 'steer2d', required: 'required', why: 'move' },
    { capability: 'press', required: 'required', why: 'act' },
    { capability: 'haptic', required: 'optional', why: 'feel the game' },
  ],
});

export const MODULES: Record<Game, Module> = {
  platformer: {
    game: 'platformer', title: 'Platformer', summary: 'Run and jump across the platforms with the children\'s own characters, collect diamonds and reach the flag together.',
    roles: [player('player-1', 'Player 1'), player('player-2', 'Player 2')], parameters: [], levers: [],
  },
  firefly: {
    game: 'firefly', title: 'Firefly Jar', summary: 'Swing the controllers like nets to catch fireflies in a shared jar, while the owl, the rain and colour challenges make it harder.',
    roles: [player('catcher-1', 'Catcher 1'), player('catcher-2', 'Catcher 2')],
    parameters: [{ name: 'goal', label: 'Fireflies to fill the jar', kind: 'number', min: 8, max: 40, default: 20 }],
    levers: ['release', 'rain-on', 'rain-off', 'owl-on', 'owl-off', 'any-colour', 'only-gold', 'only-blue', 'only-pink', 'only-green'],
  },
  cockpit: {
    game: 'cockpit', title: 'Cockpit', summary: 'One player flies a spacecraft through rings while the other repairs the engine from the back of the room; they must talk to succeed.',
    roles: COCKPIT_ROLES,
    parameters: [
      { name: 'seconds', label: 'Seconds of flight', kind: 'number', min: 30, max: 300, default: 120 },
      { name: 'faultGapMin', label: 'Fewest seconds between breakdowns', kind: 'number', min: 8, max: 60, default: 15 },
      { name: 'faultGapMax', label: 'Most seconds between breakdowns', kind: 'number', min: 10, max: 90, default: 28 },
      { name: 'faults', label: 'Kinds of breakdown', kind: 'set', options: ['loose', 'worn', 'pressure', 'fetch'], default: ['loose', 'worn', 'pressure', 'fetch'] },
      { name: 'fuseQuick', label: 'Seconds before a reset code or the pressure blows up the engine', kind: 'number', min: 8, max: 60, default: 15 },
      { name: 'fuseSearch', label: 'Seconds before a camera job blows up the engine', kind: 'number', min: 15, max: 90, default: 30 },
      { name: 'codeLength', label: 'Digits in a reset code', kind: 'number', min: 3, max: 8, default: 5 },
      { name: 'asteroidGap', label: 'Seconds between asteroids', kind: 'number', min: 2, max: 20, default: 6 },
    ],
    levers: ['break', 'fix', 'swap'],
  },
  'jamback': {
    game: 'jamback', title: 'Jamback', summary: 'Make a song together: switch the band on one by one and change its colour, and the song changes with it.',
    roles: [
      { id: 'colour-giver', name: 'Colour giver', needs: [
        { capability: 'pick-colour', required: 'required', why: 'change the song' },
        { capability: 'sense-colour', required: 'optional', why: 'show a real colour' },
      ] },
      { id: 'band-leader', name: 'Band leader', needs: [{ capability: 'press', required: 'required', why: 'switch the band on and off' }] },
    ],
    parameters: [],
    levers: ['red', 'yellow', 'green', 'blue', 'verse', 'chorus', 'break'],
  },
  madscan: {
    game: 'madscan', title: 'Madscan', summary: 'One player searches the house with a phone\'s camera; only the sitter at the TV can see the eggs on the cards, and shouts the way.',
    roles: [
      { id: 'searcher', name: 'Searcher', needs: [{ capability: 'roam-camera', required: 'required', why: 'show the TV the house' }] },
      { id: 'sitter', name: 'Sitter', needs: [{ capability: 'press', required: 'optional', why: 'say found it' }] },
    ],
    parameters: [{ name: 'seconds', label: 'Seconds to find the eggs', kind: 'number', min: 60, max: 900, default: 300 }],
    levers: ['swap'],
  },
};

export type GamePlan = {
  id: string; title: string; game: Game; summary: string;
  // Who made it: shipped with the platform, written by the parent, or proposed by the game designer.
  by: 'built-in' | 'parent' | 'designer';
  parameters: Parameters;
  // The storyteller's moves allowed in this plan (a subset of the module's levers).
  levers: string[];
  story: { premise: string; artBrief: string };
  checklist: string[];
};

export const defaults = (game: Game): Parameters =>
  Object.fromEntries(MODULES[game].parameters.map(spec => [spec.name, spec.kind === 'number' ? spec.default : [...spec.default]]));

// Checks a plan from anywhere (the parent, the designer, the database) against its module; anything
// outside the limits is clamped or dropped, so a plan can never ask a game for something it cannot do.
export function checkPlan(raw: unknown): GamePlan | undefined {
  if (typeof raw !== 'object' || raw === null) return undefined;
  const plan = raw as Record<string, unknown>;
  const game = GAMES.find(item => item === plan.game);
  const text = (value: unknown, max: number) => (typeof value === 'string' ? value.replace(/[\p{Cc}]+/gu, ' ').trim().slice(0, max) : '');
  const id = text(plan.id, 60);
  if (!game || !/^[a-z0-9-]{1,60}$/.test(id)) return undefined;
  const module = MODULES[game];
  const given = typeof plan.parameters === 'object' && plan.parameters !== null ? plan.parameters as Record<string, unknown> : {};
  const parameters: Parameters = {};
  for (const spec of module.parameters) {
    const value = given[spec.name];
    if (spec.kind === 'number') {
      parameters[spec.name] = Number.isFinite(value) ? Math.max(spec.min, Math.min(spec.max, Math.round(value as number))) : spec.default;
    } else {
      const chosen = Array.isArray(value) ? spec.options.filter(option => value.includes(option)) : [];
      parameters[spec.name] = chosen.length ? chosen : [...spec.default];
    }
  }
  if (game === 'cockpit' && (parameters.faultGapMax as number) < (parameters.faultGapMin as number)) parameters.faultGapMax = parameters.faultGapMin;
  const story = typeof plan.story === 'object' && plan.story !== null ? plan.story as Record<string, unknown> : {};
  return {
    id, game, title: text(plan.title, 80) || module.title, summary: text(plan.summary, 300),
    by: plan.by === 'built-in' || plan.by === 'designer' ? plan.by : 'parent',
    parameters,
    levers: Array.isArray(plan.levers) ? module.levers.filter(lever => (plan.levers as unknown[]).includes(lever)) : [...module.levers],
    story: { premise: text(story.premise, 400), artBrief: text(story.artBrief, 400) },
    checklist: Array.isArray(plan.checklist) ? plan.checklist.slice(0, 10).map(item => text(item, 160)).filter(Boolean) : [],
  };
}

// Plans that ship with the platform: each game as it is, and a cockpit for homes without a camera.
export const BUILT_IN_PLANS: GamePlan[] = [
  {
    id: 'platformer-classic', title: 'Platformer', game: 'platformer', by: 'built-in', summary: MODULES.platformer.summary,
    parameters: defaults('platformer'), levers: [], story: { premise: '', artBrief: '' },
    checklist: ['A controller or a keyboard per player'],
  },
  {
    id: 'firefly-classic', title: 'Firefly Jar', game: 'firefly', by: 'built-in', summary: MODULES.firefly.summary,
    parameters: defaults('firefly'), levers: [...MODULES.firefly.levers], story: { premise: '', artBrief: '' },
    checklist: ['A DualSense per player on a USB cable, or a mouse', 'Room to swing the controllers'],
  },
  {
    id: 'cockpit-classic', title: 'Cockpit', game: 'cockpit', by: 'built-in', summary: MODULES.cockpit.summary,
    parameters: defaults('cockpit'), levers: [...MODULES.cockpit.levers], story: { premise: '', artBrief: '' },
    checklist: ['Two seats in front of the TV', 'The repairer\'s station at the back of the room, out of sight of the TV'],
  },
  {
    id: 'cockpit-no-camera', title: 'Cockpit: buttons only', game: 'cockpit', by: 'built-in',
    summary: 'The cockpit without the "fit a new part" breakdowns, for homes without a phone camera: only loose parts and pressure.',
    parameters: { ...defaults('cockpit'), faults: ['loose', 'pressure'] }, levers: [...MODULES.cockpit.levers], story: { premise: '', artBrief: '' },
    checklist: ['Two seats in front of the TV', 'Colour buttons for the repairer: a second controller, the Stream Deck, the Pico panel or the keyboard'],
  },
  {
    id: 'cockpit-short', title: 'Cockpit: a short hop', game: 'cockpit', by: 'built-in',
    summary: 'A quick flight for the youngest or for the end of the evening: one minute and gentle breakdowns.',
    parameters: { ...defaults('cockpit'), seconds: 60, faultGapMin: 25, faultGapMax: 40, faults: ['loose'] }, levers: ['fix', 'swap'], story: { premise: '', artBrief: '' },
    checklist: ['Two seats in front of the TV'],
  },
  {
    id: 'jamback-jam', title: 'Jamback', game: 'jamback', by: 'built-in', summary: MODULES['jamback'].summary,
    parameters: defaults('jamback'), levers: [...MODULES['jamback'].levers], story: { premise: '', artBrief: '' },
    checklist: ['The TV\'s sound turned up', 'A keyboard, the Stream Deck or the director to switch the band on'],
  },
  {
    id: 'madscan-eggs', title: 'Madscan: the egg hunt', game: 'madscan', by: 'built-in', summary: MODULES.madscan.summary,
    parameters: defaults('madscan'), levers: [...MODULES.madscan.levers], story: { premise: '', artBrief: '' },
    checklist: ['The phone camera allowed on the setup page', 'Madscan cards printed and hung around the house', 'Eggs placed on the cards from the director', 'A phone in the searcher\'s seat'],
  },
];
