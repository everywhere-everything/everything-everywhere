// The flow bench (app/pages/director/flow/): the real cockpit world started from a chosen moment, driven by
// recorded inputs so any moment can be replayed exactly, with an autopilot for trying the repairer's side alone.
import { FETCH_OBJECTS, HUNT_COLOURS, PART_COLOURS } from '#shared/protocol.ts';
import type { CockpitDirection, RepairAction } from '#shared/protocol.ts';
import { createWorld, stepWorld, SECOND, type CockpitSettings, type Fault, type World, type WorldEvent } from './world.ts';
import { noteRepair, type LastRepair } from './view.ts';

export const SCENARIOS = ['take-off', 'loose', 'worn', 'fetch', 'pressure', 'left-open', 'last-seconds'] as const;
export type Scenario = typeof SCENARIOS[number];
export const SCENARIO_TITLES: Record<Scenario, string> = {
  'take-off': 'Take-off (first fault after 8 s)',
  loose: 'A loose part, just broken',
  worn: 'A worn part, just broken',
  fetch: 'A part to swap (find an object), just broken',
  pressure: 'Pressure off, just broken',
  'left-open': 'A reset code left for 10 s (5 s before the engine blows up)',
  'last-seconds': 'The last 15 seconds of a flight',
};

// What the parent at the director can do to a flight.
export type Lever = 'break' | 'fix';
// One tick's worth of input. The stick holds its last position until a new one is recorded.
// `notes` are what the bench noticed, such as a repair from a device not cast for it.
export type TakeInput = { tick: number; pilot?: { x: number; y: number }; actions?: RepairAction[]; horn?: true; lever?: Lever; notes?: string[] };
// Everything needed to play a flight again exactly: where it started and what everyone did.
export type Take = { scenario: Scenario; seed: number; settings: CockpitSettings; inputs: TakeInput[] };

export type Moment = { tick: number; kind: WorldEvent['kind'] | 'note' | 'lever'; text: string };
export type Run = { world: World; direction: CockpitDirection; pilot: { x: number; y: number }; repair: LastRepair; moments: Moment[]; next: number };

const CALM: CockpitDirection = { pilot: 'left', breaks: 0, fixes: 0, swaps: 0 };
const STILL = { pilot: { x: 0, y: 0 }, actions: [], horn: false };

// Moves a world's clock on without flying, keeping its schedule the same distance ahead.
function at(world: World, tick: number): World {
  const shift = tick - world.tick;
  return { ...world, tick, nextRing: world.nextRing + shift, nextAsteroid: world.nextAsteroid + shift, nextFault: world.nextFault + shift };
}

function calmFor(world: World, ticks: number): World {
  let next = { ...world, nextFault: Infinity };
  for (let i = 0; i < ticks; i++) next = stepWorld(next, STILL, CALM);
  return { ...next, events: [] };
}

// The world at the chosen moment. A few seconds of calm flight come first, so rings are already on their way.
export function startWorld(scenario: Scenario, seed: number, settings: CockpitSettings): World {
  const fresh = createWorld(seed, settings);
  if (scenario === 'take-off') return fresh;
  const colour = PART_COLOURS[seed % PART_COLOURS.length];
  const object = FETCH_OBJECTS[seed % FETCH_OBJECTS.length];
  // A code that changes with the seed: each digit from the seed's own digits in base four.
  const code = Array.from({ length: settings.codeLength }, (_, index) => 1 + Math.floor((seed * 7919) / 4 ** index) % 4);
  const start = scenario === 'last-seconds' ? Math.max(0, settings.seconds - 17) * SECOND : scenario === 'left-open' ? 18 * SECOND : 0;
  const warm = calmFor(at(fresh, start), 2 * SECOND);
  const faults: Partial<Record<Scenario, Fault>> = {
    loose: { kind: 'loose', colour, code, entered: 0 },
    'left-open': { kind: 'loose', colour, code, entered: 0 },
    worn: { kind: 'worn', colour, hunt: HUNT_COLOURS[(seed * 3) % HUNT_COLOURS.length] },
    fetch: { kind: 'fetch', colour, object },
    pressure: { kind: 'pressure', colour, target: warm.dial < 0.5 ? 0.8 : 0.2, heldTicks: 0 },
  };
  const fault = faults[scenario];
  if (!fault) return { ...warm, nextFault: warm.tick + settings.faultGap.min * SECOND };
  const since = scenario === 'left-open' ? warm.tick - 10 * SECOND : warm.tick;
  return { ...warm, fault, faultSince: since, malfunction: 1 };
}

export function begin(take: Take): Run {
  return { world: startWorld(take.scenario, take.seed, take.settings), direction: CALM, pilot: { x: 0, y: 0 }, repair: null, moments: [], next: 0 };
}

const describe = (event: WorldEvent): string => {
  switch (event.kind) {
    case 'fault': return `Broke: ${event.colour} ${event.fault}${event.object ? ` (${event.object})` : ''}`;
    case 'code': return event.outcome === 'right' ? `Code: ${event.entered} digits in` : 'Code: wrong digit, starts again';
    case 'no-effect': return 'A repair did nothing';
    case 'worse': return `Malfunction ${event.malfunction}`;
    case 'fixed': return 'Fixed';
    case 'ring': return 'Through a ring';
    case 'missed': return 'Missed a ring';
    case 'horn': return 'Toot';
    case 'landed': return 'Docked';
    case 'crash': return event.wreck === 'engine' ? 'The engine blew up' : 'Crashed into an asteroid';
  }
};

// One tick, with whatever was recorded for it.
export function step(run: Run, input: TakeInput | undefined): Run {
  const pilot = input?.pilot ?? run.pilot;
  const direction = input?.lever === 'break' ? { ...run.direction, breaks: run.direction.breaks + 1 }
    : input?.lever === 'fix' ? { ...run.direction, fixes: run.direction.fixes + 1 } : run.direction;
  const tick = run.world.tick;
  const world = stepWorld(run.world, { pilot, actions: input?.actions ?? [], horn: input?.horn ?? false }, direction);
  const moments = [...run.moments];
  if (input?.lever) moments.push({ tick, kind: 'lever', text: input.lever === 'break' ? 'Director: break something' : 'Director: fix everything' });
  for (const note of input?.notes ?? []) moments.push({ tick, kind: 'note', text: note });
  let repair = run.repair;
  for (const event of world.events) {
    repair = noteRepair(repair, event);
    moments.push({ tick: world.tick, kind: event.kind, text: describe(event) });
  }
  return { world, direction, pilot, repair, moments, next: run.next + (input ? 1 : 0) };
}

// The recorded input for the tick the run is at, if any.
export function inputFor(take: Take, run: Run): TakeInput | undefined {
  const input = take.inputs[run.next];
  return input && input.tick === run.world.tick ? input : undefined;
}

// The flight as it stood at `tick`, played again from the start. Stops early if the flight ended.
export function replayTo(take: Take, tick: number): Run {
  let run = begin(take);
  while (run.world.tick < tick && run.world.flight === 'flying') run = step(run, inputFor(take, run));
  return run;
}

// Where two flights of the same take first differ, so that a change to the rules can point at its effect.
export type Difference = { tick: number; before: Moment | null; after: Moment | null };
export function firstDifference(before: Moment[], after: Moment[]): Difference | null {
  for (let index = 0; index < Math.max(before.length, after.length); index++) {
    const was = before[index] ?? null, now = after[index] ?? null;
    if (was && now && was.tick === now.tick && was.kind === now.kind && was.text === now.text) continue;
    return { tick: Math.min(was?.tick ?? Infinity, now?.tick ?? Infinity), before: was, after: now };
  }
  return null;
}

// Whether something read back from a paste or from storage can be played as a take.
export function isTake(value: unknown): value is Take {
  const given = value as Take | null;
  return !!given && SCENARIOS.includes(given.scenario) && typeof given.seed === 'number' && Array.isArray(given.inputs) && typeof given.settings?.seconds === 'number';
}

// Keeps the inputs from before `tick`, so a new input at `tick` starts a new branch from there.
export function branch(take: Take, tick: number): Take {
  return { ...take, inputs: take.inputs.filter(input => input.tick < tick) };
}

// Adds an input; inputs for the same tick are merged.
export function record(take: Take, input: TakeInput): Take {
  const last = take.inputs.at(-1);
  if (last?.tick === input.tick) {
    const merged: TakeInput = { ...last, ...input, actions: [...(last.actions ?? []), ...(input.actions ?? [])], notes: [...(last.notes ?? []), ...(input.notes ?? [])] };
    return { ...take, inputs: [...take.inputs.slice(0, -1), merged] };
  }
  return { ...take, inputs: [...take.inputs, input] };
}

const clamp = (value: number) => Math.max(-1, Math.min(1, value));

// Flies towards the nearest ring and away from asteroids about to arrive, so one person can try the repairs.
export function autopilot(world: World): { x: number; y: number } {
  const { craft } = world;
  const ring = world.rings.reduce<World['rings'][number] | undefined>((nearest, item) => (!nearest || item.z < nearest.z ? item : nearest), undefined);
  let x = ring?.x ?? 0, y = ring?.y ?? 0;
  for (const rock of world.asteroids) {
    if (rock.z > 0.45) continue;
    const dx = craft.x - rock.x, dy = craft.y - rock.y;
    const distance = Math.hypot(dx, dy) || 0.01;
    if (distance < 0.4) { x += (dx / distance) * (0.4 - distance) * 4; y += (dy / distance) * (0.4 - distance) * 4; }
  }
  return { x: clamp((x - craft.x) * 5), y: clamp((y - craft.y) * 5) };
}
