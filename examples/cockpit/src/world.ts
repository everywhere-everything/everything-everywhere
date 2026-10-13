// Cockpit rules: a pure fixed-tick simulation. The pilot steers the spacecraft through as many rings as
// possible before the flight ends, while the engine breaks;
// the repairer in the back fixes it with the Pico panel and a phone. Wrong repairs make the craft
// shake and drift until the engine is put right. Rendering, sound and controllers read the world only.
import { FETCH_OBJECTS, MAX_MALFUNCTION, PART_COLOURS } from '../../../shared/protocol.ts';
import type { CockpitDirection, FaultKind, FetchObject, PartColour, RepairAction } from '../../../shared/protocol.ts';

export const WIDTH = 1280;
export const HEIGHT = 720;
export const DT = 1 / 120;
// The default flight length; a game plan may set another (see CockpitSettings).
export const FLIGHT_SECONDS = 120;
const SECOND = 120; // ticks
// The craft and rings live in a view box from -1 to 1 each way; rings travel from z 1 (far) to 0.
export const RING_RADIUS = 0.3;
const RING_SPEED = 0.36; // z a second
const RING_EVERY = 3 * SECOND;
const MAX_SPEED = 1.3;
// A broken engine slows the craft and, until it is repaired, pushes it around.
const FAULT_SPEED = 0.6;
const FIRST_FAULT = 8 * SECOND;
const TIGHTEN_TURNS = 3;
// The dial must sit this close to the target for this long to fix the pressure.
export const DIAL_TOLERANCE = 0.07;
const DIAL_HOLD = SECOND;
// Turning the dial this much further from the target than where it started is a wrong move.
const DIAL_OVERSHOOT = 0.25;
// With no fault left to fix, the shaking eases one level at a time.
const CALM_DOWN = 10 * SECOND;

export type Fault =
  | { kind: 'loose'; colour: PartColour; turnsLeft: number }
  | { kind: 'worn'; colour: PartColour }
  // The repairer must find this object and show it to the phone's camera; only the pilot is told which.
  | { kind: 'fetch'; colour: PartColour; object: FetchObject }
  | { kind: 'pressure'; colour: PartColour; target: number; startDistance: number; heldTicks: number; overshot: boolean };
// What a game plan may change (shared/modules.ts): seconds of flight, seconds between faults, and which
// kinds of fault happen (a kit without a camera leaves out worn parts and fetching, for example).
export type CockpitSettings = { seconds: number; faultGap: { min: number; max: number }; faults: FaultKind[] };
export const DEFAULT_SETTINGS: CockpitSettings = { seconds: FLIGHT_SECONDS, faultGap: { min: 15, max: 28 }, faults: ['loose', 'worn', 'pressure', 'fetch'] };

export type Ring = { id: number; x: number; y: number; z: number };
export type Craft = { x: number; y: number; vx: number; vy: number; driftX: number; driftY: number };
export type WorldEvent =
  | { kind: 'ring' }
  | { kind: 'missed' }
  | { kind: 'fault'; fault: FaultKind; colour: PartColour; object?: FetchObject }
  | { kind: 'tighten'; colour: PartColour; turnsLeft: number }
  | { kind: 'no-effect'; colour: PartColour }
  | { kind: 'wrong'; malfunction: number }
  | { kind: 'fixed'; malfunction: number }
  | { kind: 'calmer'; malfunction: number }
  | { kind: 'horn' }
  // The flight is over and the craft docks at the space station.
  | { kind: 'landed' };
// `pilot` is the stick, -1..1 each way; `actions` are repairs that arrived since the last tick.
export type Inputs = { pilot: { x: number; y: number }; actions: RepairAction[]; horn: boolean };
export type World = {
  tick: number; rng: number; nextId: number; paused: boolean; landed: boolean;
  craft: Craft; rings: Ring[]; collected: number; nextRing: number;
  fault: Fault | null; nextFault: number; dial: number; malfunction: number; calmAt: number;
  breaks: number; fixes: number;
  settings: CockpitSettings;
  events: WorldEvent[];
};

// mulberry32: a small seeded generator, so a replay of the same inputs gives the same flight.
function random(state: number): [number, number] {
  let t = (state + 0x6d2b79f5) >>> 0;
  const next = t;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return [((t ^ (t >>> 14)) >>> 0) / 4294967296, next];
}

class Rng {
  state: number;
  constructor(state: number) { this.state = state; }
  next(): number { const [value, state] = random(this.state); this.state = state; return value; }
  between(min: number, max: number): number { return min + this.next() * (max - min); }
  pick<T>(items: readonly T[]): T { return items[Math.floor(this.next() * items.length)]; }
}

export function createWorld(seed = 1, settings: CockpitSettings = DEFAULT_SETTINGS): World {
  return {
    tick: 0, rng: seed, nextId: 0, paused: false, landed: false,
    craft: { x: 0, y: 0, vx: 0, vy: 0, driftX: 0, driftY: 0 }, rings: [], collected: 0, nextRing: SECOND,
    fault: null, nextFault: FIRST_FAULT, dial: 0.5, malfunction: 0, calmAt: 0,
    breaks: 0, fixes: 0, settings, events: [],
  };
}

// A fresh flight that keeps the generator moving and takes the director's current counts as its baseline.
export function restartWorld(world: World, direction: CockpitDirection, settings: CockpitSettings = world.settings): World {
  return { ...createWorld(world.rng, settings), breaks: direction.breaks, fixes: direction.fixes };
}

export function pauseWorld(world: World, paused: boolean): World {
  return world.landed ? world : { ...world, paused };
}

function breakSomething(world: World, rng: Rng, events: WorldEvent[]): Fault {
  const colour = rng.pick(PART_COLOURS);
  const kind = rng.pick(world.settings.faults.length ? world.settings.faults : DEFAULT_SETTINGS.faults);
  let fault: Fault;
  if (kind === 'pressure') {
    // The target is always well away from where the dial sits, so there is something to do.
    const target = world.dial < 0.5 ? rng.between(0.65, 0.95) : rng.between(0.05, 0.35);
    fault = { kind, colour, target, startDistance: Math.abs(world.dial - target), heldTicks: 0, overshot: false };
  } else if (kind === 'fetch') {
    fault = { kind, colour, object: rng.pick(FETCH_OBJECTS) };
  } else {
    fault = kind === 'loose' ? { kind, colour, turnsLeft: TIGHTEN_TURNS } : { kind, colour };
  }
  events.push(fault.kind === 'fetch' ? { kind: 'fault', fault: kind, colour, object: fault.object } : { kind: 'fault', fault: kind, colour });
  return fault;
}

type Engine = Pick<World, 'fault' | 'dial' | 'malfunction' | 'nextFault' | 'calmAt'> & { gap: CockpitSettings['faultGap'] };

function wrong(engine: Engine, tick: number, events: WorldEvent[]) {
  engine.malfunction = Math.min(MAX_MALFUNCTION, engine.malfunction + 1);
  engine.calmAt = tick + CALM_DOWN;
  events.push({ kind: 'wrong', malfunction: engine.malfunction });
}

function fixed(engine: Engine, tick: number, rng: Rng, events: WorldEvent[]) {
  engine.fault = null;
  engine.malfunction = Math.max(0, engine.malfunction - 1);
  engine.calmAt = tick + CALM_DOWN;
  engine.nextFault = tick + Math.round(rng.between(engine.gap.min, engine.gap.max) * SECOND);
  events.push({ kind: 'fixed', malfunction: engine.malfunction });
}

function repair(engine: Engine, action: RepairAction, tick: number, rng: Rng, events: WorldEvent[]) {
  const fault = engine.fault;
  if (action.kind === 'dial') {
    engine.dial = action.level;
    if (fault?.kind !== 'pressure') return;
    const distance = Math.abs(action.level - fault.target);
    if (distance > fault.startDistance + DIAL_OVERSHOOT && !fault.overshot) {
      engine.fault = { ...fault, overshot: true };
      wrong(engine, tick, events);
    } else if (distance <= fault.startDistance && fault.overshot) {
      engine.fault = { ...fault, overshot: false };
    }
    return;
  }
  if (action.kind === 'object') {
    // An object shown while nothing needs fetching is not a mistake, only a curious repairer.
    if (fault?.kind !== 'fetch') return;
    if (fault.object === action.object) fixed(engine, tick, rng, events);
    else wrong(engine, tick, events);
    return;
  }
  // The right part, but the wrong way of fixing it: nothing happens, which is a clue in itself.
  const rightPart = fault !== null && fault.colour === action.colour;
  if (action.kind === 'tighten' && fault?.kind === 'loose' && rightPart) {
    const turnsLeft = fault.turnsLeft - 1;
    events.push({ kind: 'tighten', colour: action.colour, turnsLeft });
    if (turnsLeft > 0) engine.fault = { ...fault, turnsLeft };
    else fixed(engine, tick, rng, events);
  } else if (action.kind === 'part' && fault?.kind === 'worn' && rightPart) {
    fixed(engine, tick, rng, events);
  } else if (rightPart) {
    events.push({ kind: 'no-effect', colour: action.colour });
  } else {
    wrong(engine, tick, events);
  }
}

function fly(craft: Craft, pilot: Inputs['pilot'], drift: number, tick: number, rng: Rng): Craft {
  const next = { ...craft };
  // Each second an engine that needs repair picks a new direction to shove the craft in.
  if (tick % SECOND === 0) {
    next.driftX = drift ? rng.between(-1, 1) * 0.55 * drift : 0;
    next.driftY = drift ? rng.between(-1, 1) * 0.4 * drift : 0;
  }
  const clamp = (v: number) => Math.max(-1, Math.min(1, Number.isFinite(v) ? v : 0));
  const targetX = clamp(pilot.x) * MAX_SPEED + next.driftX;
  const targetY = clamp(pilot.y) * MAX_SPEED + next.driftY;
  next.vx += (targetX - next.vx) * Math.min(1, 6 * DT);
  next.vy += (targetY - next.vy) * Math.min(1, 6 * DT);
  next.x = Math.max(-1, Math.min(1, next.x + next.vx * DT));
  next.y = Math.max(-1, Math.min(1, next.y + next.vy * DT));
  return next;
}

export function stepWorld(world: World, inputs: Inputs, direction: CockpitDirection): World {
  if (world.paused || world.landed) return world.events.length ? { ...world, events: [] } : world;
  const rng = new Rng(world.rng);
  const tick = world.tick + 1;
  const events: WorldEvent[] = [];
  const engine: Engine = { fault: world.fault, dial: world.dial, malfunction: world.malfunction, nextFault: world.nextFault, calmAt: world.calmAt, gap: world.settings.faultGap };

  // The director can fix everything at once, or break something right now.
  if (direction.fixes > world.fixes) {
    engine.fault = null;
    engine.malfunction = 0;
    engine.nextFault = tick + engine.gap.min * SECOND;
    events.push({ kind: 'fixed', malfunction: 0 });
  }
  if ((direction.breaks > world.breaks || tick >= engine.nextFault) && !engine.fault) {
    engine.fault = breakSomething({ ...world, dial: engine.dial }, rng, events);
  }
  for (const action of inputs.actions) repair(engine, action, tick, rng, events);
  if (engine.fault?.kind === 'pressure') {
    const held = Math.abs(engine.dial - engine.fault.target) <= DIAL_TOLERANCE ? engine.fault.heldTicks + 1 : 0;
    if (held >= DIAL_HOLD) fixed(engine, tick, rng, events);
    else engine.fault = { ...engine.fault, heldTicks: held };
  }
  if (!engine.fault && engine.malfunction > 0 && tick >= engine.calmAt) {
    engine.malfunction -= 1;
    engine.calmAt = tick + CALM_DOWN;
    events.push({ kind: 'calmer', malfunction: engine.malfunction });
  }
  if (inputs.horn) events.push({ kind: 'horn' });

  // The craft only gets shoved around while a repair is due; once the engine is right it flies true.
  const drift = engine.fault ? Math.max(1, engine.malfunction) : 0;
  const craft = fly(world.craft, inputs.pilot, drift, tick, rng);
  const speed = engine.fault ? FAULT_SPEED : 1;
  let nextId = world.nextId;
  let nextRing = world.nextRing;
  let collected = world.collected;
  const rings: Ring[] = [];
  for (const ring of world.rings) {
    const z = ring.z - RING_SPEED * speed * DT;
    if (z > 0) { rings.push({ ...ring, z }); continue; }
    const through = Math.hypot(ring.x - craft.x, ring.y - craft.y) < RING_RADIUS;
    if (through) collected += 1;
    events.push({ kind: through ? 'ring' : 'missed' });
  }
  const flightTicks = world.settings.seconds * SECOND;
  // A ring only appears if it can still reach the craft before the flight ends.
  const reachTicks = Math.ceil(SECOND / (RING_SPEED * speed));
  if (tick >= nextRing && tick + reachTicks <= flightTicks) {
    // Each ring sits near the last, so the path reads as a gentle trail across the sky.
    const last = rings.at(-1) ?? { x: craft.x, y: craft.y };
    const wander = (from: number) => Math.max(-0.75, Math.min(0.75, from + rng.between(-0.6, 0.6)));
    rings.push({ id: nextId++, x: wander(last.x), y: wander(last.y), z: 1 });
    nextRing = tick + Math.round(RING_EVERY / speed);
  }
  const landed = tick >= flightTicks;
  if (landed) events.push({ kind: 'landed' });

  return {
    ...world, fault: engine.fault, dial: engine.dial, malfunction: engine.malfunction, nextFault: engine.nextFault, calmAt: engine.calmAt, tick, rng: rng.state, nextId, craft, rings, collected, nextRing, landed,
    breaks: direction.breaks, fixes: direction.fixes, events,
  };
}

export function secondsLeft(world: World): number {
  return Math.max(0, Math.ceil((world.settings.seconds * SECOND - world.tick) / SECOND));
}

// How close the dial is to the pressure target, for the gauges and the pilot's phone.
export function closeness(world: World): number | null {
  if (world.fault?.kind !== 'pressure') return null;
  return Math.max(0, 1 - Math.abs(world.dial - world.fault.target));
}
