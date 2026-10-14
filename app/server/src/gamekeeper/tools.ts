// What the gamekeeper can do. Each tool says which layer may use it; layer 1 (the fast model) controls the
// games, layer 2 (the main model) may also administer the Pi through the helper. Tool results describe
// players by number, never by name, so names stay in the house.
import { FIREFLY_COLOURS, GAMES } from '#shared/protocol.ts';
import type { ActivityEntry, ActivityKind, Command } from '#shared/protocol.ts';
import { DISRUPTIVE, HELPER_ACTIONS, type Helper, type HelperAction } from '../helper.ts';

export type ToolContext = {
  apply: (command: Command) => void;
  // A short, name-free description of the session, TV, devices and Pi.
  describe: () => Promise<string>;
  activity: (limit: number) => ActivityEntry[];
  helper: Helper;
  // Asks the parent in the chat; resolves false on no or after a while without an answer.
  confirm: (question: string) => Promise<boolean>;
  note: (kind: ActivityKind, message: string) => void;
  // Asks the art director for a look and music from a brief; returns what it chose.
  art: (brief: string) => Promise<string>;
  // Asks the game designer for a plan; returns its proposal. Using a plan switches the TV to it.
  design: (brief: string) => Promise<string>;
  usePlan: (id: string) => string;
  // Asks the world builder for a world (or a change to the active one); going there switches every screen.
  buildWorld: (brief: string, change: boolean) => Promise<string>;
  goToWorld: (id: string) => string;
};

type Schema = { type: 'object'; properties: Record<string, unknown>; required: string[]; additionalProperties: false };
export type ToolDef = {
  name: string; description: string; schema: Schema;
  // The lowest layer allowed to use the tool.
  layer: 1 | 2;
  run: (input: Record<string, unknown>, context: ToolContext) => Promise<string>;
};

const none: Schema = { type: 'object', properties: {}, required: [], additionalProperties: false };
const oneOf = <T extends string>(name: string, values: readonly T[], description: string): Schema => ({
  type: 'object', properties: { [name]: { type: 'string', enum: [...values], description } }, required: [name], additionalProperties: false,
});
const pick = <T extends string>(values: readonly T[], value: unknown): T | undefined => values.find(item => item === value);

const LEVERS = ['release', 'rain-on', 'rain-off', 'owl-on', 'owl-off', 'any-colour', ...FIREFLY_COLOURS.map(colour => `only-${colour}` as const)] as const;
function leverCommand(lever: typeof LEVERS[number]): Command {
  switch (lever) {
    case 'release': return { type: 'firefly-release' };
    case 'rain-on': case 'rain-off': return { type: 'firefly-rain', on: lever === 'rain-on' };
    case 'owl-on': case 'owl-off': return { type: 'firefly-owl', on: lever === 'owl-on' };
    case 'any-colour': return { type: 'firefly-only', colour: null };
    default: return { type: 'firefly-only', colour: pick(FIREFLY_COLOURS, lever.slice('only-'.length)) ?? null };
  }
}

export const ESCALATE = 'escalate';

export const TOOLS: ToolDef[] = [
  {
    name: 'get_status', layer: 1, schema: none,
    description: 'What is happening now: the game and round, how many players are named, what the TV reports, which devices are connected, and the Pi\'s health.',
    run: async (_input, context) => context.describe(),
  },
  {
    name: 'get_activity', layer: 1,
    schema: { type: 'object', properties: { limit: { type: 'integer', description: 'How many recent entries, newest first: 1 to 50.' } }, required: ['limit'], additionalProperties: false },
    description: 'The Pi\'s recent activity log: rounds, game changes, setup changes, devices joining and leaving, voice and music problems.',
    run: async (input, context) => {
      const limit = Math.max(1, Math.min(50, Number(input.limit) || 10));
      return context.activity(limit).map(entry => `${entry.at} [${entry.kind}] ${entry.message}`).join('\n') || 'The log is empty.';
    },
  },
  {
    name: 'select_game', layer: 1, schema: oneOf('game', GAMES, 'platformer, firefly (Firefly Jar), cockpit (the spacecraft) or music-box (Music Box, a song the room plays together).'),
    description: 'Switch the TV to another game. It waits at that game\'s start screen.',
    run: async (input, context) => {
      const game = pick(GAMES, input.game);
      if (!game) return 'Unknown game.';
      context.apply({ type: 'select-game', game });
      return `The TV now shows ${game}, waiting to start.`;
    },
  },
  {
    name: 'start_round', layer: 1, schema: none, description: 'Start (or restart) a round of the current game.',
    run: async (_input, context) => { context.apply({ type: 'start' }); return 'Round started.'; },
  },
  {
    name: 'stop_round', layer: 1, schema: none, description: 'Stop the current round; the TV goes back to the start screen.',
    run: async (_input, context) => { context.apply({ type: 'stop' }); return 'Round stopped.'; },
  },
  {
    name: 'cockpit', layer: 1, schema: oneOf('action', ['swap', 'break', 'fix'] as const, 'ask the players to swap seats (they do it in the room), break something now, or fix everything.'),
    description: 'Cockpit levers: hand the controls to the other seat, break an engine part, or fix everything at once.',
    run: async (input, context) => {
      const action = pick(['swap', 'break', 'fix'] as const, input.action);
      if (!action) return 'Unknown action.';
      context.apply({ type: action === 'swap' ? 'cockpit-swap' : action === 'break' ? 'cockpit-break' : 'cockpit-fix' });
      return `Cockpit: ${action} done.`;
    },
  },
  {
    name: 'firefly', layer: 1, schema: oneOf('lever', LEVERS, 'Which Firefly Jar lever to pull.'),
    description: 'Firefly Jar levers: release more fireflies, rain on or off, the owl awake or asleep, or a colour challenge.',
    run: async (input, context) => {
      const lever = pick(LEVERS, input.lever);
      if (!lever) return 'Unknown lever.';
      context.apply(leverCommand(lever));
      return `Firefly Jar: ${lever} done.`;
    },
  },
  {
    name: 'music', layer: 1, schema: oneOf('action', ['resume', 'pause', 'ban-current'] as const, 'Carry on playing, pause, or never play the current song in this world again (and skip it).'),
    description: 'Resume or pause the music on the Spotify speaker, or ban the song playing now. To choose new songs for a mood, use the art tool with a brief about the music.',
    run: async (input, context) => {
      context.apply(input.action === 'pause' ? { type: 'music-pause' } : input.action === 'ban-current' ? { type: 'music-ban-current' } : { type: 'music-resume' });
      return `Music: ${input.action === 'pause' ? 'paused' : input.action === 'ban-current' ? 'song banned and skipped' : 'playing'}.`;
    },
  },
  {
    name: 'art', layer: 1,
    schema: { type: 'object', properties: { brief: { type: 'string', description: 'The mood, time of day, weather or music the parent asked for, in a sentence.' } }, required: ['brief'], additionalProperties: false },
    description: 'Ask the art director to change the look on the TV (time of day, weather, light, a title card) and the music, from a short brief. Use "usual" in the brief to go back to the normal look.',
    run: async (input, context) => context.art(String(input.brief ?? '').slice(0, 400)),
  },
  {
    name: 'design_game', layer: 1,
    schema: { type: 'object', properties: { brief: { type: 'string', description: 'What the parent wants tonight: time, mood, how many play, anything special.' } }, required: ['brief'], additionalProperties: false },
    description: 'Ask the game designer to compose a game plan for tonight from what the family has. It proposes; the parent decides whether to use it.',
    run: async (input, context) => context.design(String(input.brief ?? '').slice(0, 600)),
  },
  {
    name: 'use_plan', layer: 1,
    schema: { type: 'object', properties: { id: { type: 'string', description: 'The plan id, as the designer or the plan list gave it.' } }, required: ['id'], additionalProperties: false },
    description: 'Use a game plan: the TV switches to its game and settings, and the storyteller and art director take it from there. Only when the parent has said to use it.',
    run: async (input, context) => context.usePlan(String(input.id ?? '')),
  },
  {
    name: 'build_world', layer: 1,
    schema: {
      type: 'object', additionalProperties: false, required: ['brief', 'change'],
      properties: {
        brief: { type: 'string', description: 'What the family imagines, in their own words as far as possible (no names).' },
        change: { type: 'boolean', description: 'true to change the active world, false for a new world.' },
      },
    },
    description: 'Ask the world builder to make a world the games take place in (its look, what is true there, what things are called), or to change the active one. It goes on the shelf; the parent decides whether to go there.',
    run: async (input, context) => context.buildWorld(String(input.brief ?? '').slice(0, 1200), input.change === true),
  },
  {
    name: 'go_to_world', layer: 1,
    schema: { type: 'object', additionalProperties: false, required: ['id'], properties: { id: { type: 'string', description: 'The world id, as the world builder or the shelf gave it.' } } },
    description: 'Make a world from the shelf the active one: every game and screen takes it on. Only when the parent has said so.',
    run: async (input, context) => context.goToWorld(String(input.id ?? '')),
  },
  {
    name: 'story', layer: 1,
    schema: {
      type: 'object', additionalProperties: false, required: ['action'],
      properties: {
        action: { type: 'string', enum: ['run', 'pause', 'off', 'next', 'steer'], description: 'Run the story, pause it, turn it off, write the next chapter now, or steer it.' },
        text: { type: 'string', description: 'For steer: what the parent wants from the story, in a sentence ("make it calmer", "a surprise for the pilot").' },
      },
    },
    description: 'The storyteller, who runs a story across the games while they are played: run, pause or turn it off, move on to the next chapter, or pass on how the parent wants it steered.',
    run: async (input, context) => {
      switch (input.action) {
        case 'run': context.apply({ type: 'story-mode', mode: 'on' }); return 'Story: running.';
        case 'pause': context.apply({ type: 'story-mode', mode: 'paused' }); return 'Story: paused.';
        case 'off': context.apply({ type: 'story-mode', mode: 'off' }); return 'Story: off.';
        case 'next': context.apply({ type: 'story-next' }); return 'Story: writing the next chapter.';
        case 'steer': {
          const text = String(input.text ?? '').replace(/[\p{Cc}]+/gu, ' ').trim().slice(0, 200);
          if (!text) return 'Nothing to steer with.';
          context.apply({ type: 'story-steer', text });
          return `Story: steered ("${text}").`;
        }
        default: return 'Unknown story action.';
      }
    },
  },
  {
    name: ESCALATE, layer: 1,
    schema: { type: 'object', properties: { reason: { type: 'string', description: 'One short sentence: why this needs the main model.' } }, required: ['reason'], additionalProperties: false },
    description: 'Hand the request to the main gamekeeper model. Use it for anything that needs planning, creative writing beyond a sentence, Pi administration or troubleshooting, or when unsure.',
    run: async () => 'Escalated.',
  },
  {
    name: 'pi', layer: 2, schema: oneOf('action', HELPER_ACTIONS, 'What to do on the Pi.'),
    description: 'Administer the Raspberry Pi through its helper: health (temperature, power, disk, memory), tv-logs, services, restart-tv, restart-server, reboot, shutdown. Restarts, reboot and shutdown ask the parent first.',
    run: async (input, context) => {
      const action = pick(HELPER_ACTIONS, input.action) as HelperAction | undefined;
      if (!action) return 'Unknown action.';
      if (DISRUPTIVE.includes(action) && !(await context.confirm(`May I ${action.replace('-', ' the ')} on the Pi?`))) {
        return `The parent declined ${action}.`;
      }
      const reply = await context.helper.run(action);
      if (DISRUPTIVE.includes(action)) context.note('gamekeeper', `Gamekeeper: ${action} on the Pi (${reply.ok ? 'done' : 'failed'})`);
      return `${reply.ok ? 'OK' : 'Failed'}:\n${reply.output}`;
    },
  },
];

// The tools a layer may use: layer 1 gets its own and `escalate`; layer 2 everything except `escalate`.
export function toolsFor(layer: 1 | 2): ToolDef[] {
  return TOOLS.filter(tool => (layer === 1 ? tool.layer === 1 : tool.name !== ESCALATE));
}
