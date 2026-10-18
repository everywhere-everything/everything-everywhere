// Cockpit rules: a pure fixed-tick simulation. The pilot steers the spacecraft through as many rings as
// possible before the flight ends, while the engine breaks and asteroids drift in. The repairer in the back
// fixes the engine with the Pico panel and a phone. The longer a fault stays open the harder the craft shakes
// and the less the pilot's stick can do, until the engine is put right; an asteroid hit, or a fault left open
// past its fuse, ends the flight.
// Rendering, sound and controllers read the world only.
import { FETCH_OBJECTS, HUNT_COLOURS, MAX_MALFUNCTION, PART_COLOURS } from '#shared/protocol.ts';
import type { CockpitDirection, FaultKind, FetchObject, HuntColour, PartColour, RepairAction } from '#shared/protocol.ts';
import type { CockpitSettings } from '#shared/levels.ts';

export const WIDTH = 1280;
export const HEIGHT = 720;
export const DT = 1 / 120;
// The default flight length; a game plan may set another (see CockpitSettings).
export const FLIGHT_SECONDS = 120;
export const SECOND = 120; // ticks
// The craft and rings live in a view box from -1 to 1 each way; rings travel from z 1 (far) to 0.
export const RING_RADIUS = 0.3;
export const RING_SPEED = 0.36; // z a second
const RING_EVERY = 3 * SECOND;
// How fast the stick moves the craft, and how quickly the craft answers it (per second); faster since decision 108.
const MAX_SPEED = 1.9;
const RESPONSE = 10;
// A broken engine slows the craft and, until it is repaired, pushes it around harder and harder.
const FAULT_SPEED = 0.6;
// One more level of malfunction (for the lights and the shaking) after each of these, up to the limit.
const WORSE_EVERY = 6 * SECOND;
// How hard the craft is shoved: 1 when a fault opens, one more every few seconds, up to this.
const UNREST_EVERY = 4 * SECOND;
export const MAX_UNREST = 5;
// The stick loses this much of its grip for each step of unrest above 1, down to a floor.
const GRIP_LOSS = 0.12;
const MIN_GRIP = 0.35;
// Asteroids fly towards the craft like rings do; touching one ends the flight.
export const ASTEROID_RADIUS = 0.14;
export const CRAFT_RADIUS = 0.07;
const FIRST_ASTEROID = 6 * SECOND;
// A ring and an asteroid that arrive within this much depth of each other keep this far apart.
const ARRIVAL_WINDOW = 0.5;
const KEEP_APART = 0.6;
// Each ring appears at least this far from the last ring and from the craft, so holding still catches nothing.
const RING_SHIFT = 0.5;
const FIRST_FAULT = 8 * SECOND;
// A loose part needs its reset code: digits from 1 to 4, one for each coloured button in part order
// (1 red, 2 yellow, 3 green, 4 blue), so the Pico panel, the Stream Deck and a controller can enter it too.
// How long the code is, how long a fault may stay open before the engine blows up (camera jobs mean a search,
// so they get longer) and how often asteroids come are settings, set by the level or a game plan.
// The dial must sit this close to the target for this long to fix the pressure.
export const DIAL_TOLERANCE = 0.07;
const DIAL_HOLD = SECOND;

export type Fault =
  // `entered` is how many digits of the code have been entered right so far.
  | { kind: 'loose'; colour: PartColour; code: number[]; entered: number }
  // A new part of the `hunt` colour must be found in the house and shown to the camera; only the pilot is told which.
  | { kind: 'worn'; colour: PartColour; hunt: HuntColour }
  // The repairer must find this object and show it to the phone's camera; only the pilot is told which.
  | { kind: 'fetch'; colour: PartColour; object: FetchObject }
  | { kind: 'pressure'; colour: PartColour; target: number; heldTicks: number };
// What a game plan may change (app/shared/modules.ts): seconds of flight, seconds between faults, and which
// kinds of fault happen (a kit without a camera leaves out worn parts and fetching, for example).
export type { CockpitSettings };
export const DEFAULT_SETTINGS: CockpitSettings = {
  seconds: FLIGHT_SECONDS, faultGap: { min: 15, max: 28 }, faults: ['loose', 'worn', 'pressure', 'fetch'],
  fuse: { quick: 15, search: 30 }, codeLength: 5, asteroidGap: 6,
};
// Seconds an open fault of this kind may stay open before the engine blows up.
export const fuseSeconds = (settings: CockpitSettings, kind: FaultKind): number => (kind === 'worn' || kind === 'fetch' ? settings.fuse.search : settings.fuse.quick);

export type Ring = { id: number; x: number; y: number; z: number };
export type Asteroid = { id: number; x: number; y: number; z: number };
// How the flight stands: still going, docked at the station when time ran out, or crashed. `wreck` says
// what ended it: an asteroid, or an engine left broken until it blew up.
export type Flight = 'flying' | 'docked' | 'crashed';
export type Wreck = 'asteroid' | 'engine';
export type Craft = { x: number; y: number; vx: number; vy: number; driftX: number; driftY: number };
export type WorldEvent =
  | { kind: 'ring' }
  | { kind: 'missed' }
  | { kind: 'fault'; fault: FaultKind; colour: PartColour; object?: FetchObject }
  // A digit of the reset code: right (one more entered) or wrong (the code starts again).
  | { kind: 'code'; entered: number; outcome: 'right' | 'wrong' }
  // An attempt that did not help: nothing is lost, and the repairer is told so.
  | { kind: 'no-effect' }
  // An open fault has been left long enough for the shaking to get worse.
  | { kind: 'worse'; malfunction: number }
  | { kind: 'fixed'; malfunction: number }
  | { kind: 'horn' }
  // The flight is over and the craft docks at the space station.
  | { kind: 'landed' }
  | { kind: 'crash'; wreck: Wreck };
// `pilot` is the stick, -1..1 each way; `actions` are repairs that arrived since the last tick.
export type Inputs = { pilot: { x: number; y: number }; actions: RepairAction[]; horn: boolean };
export type World = {
  tick: number; rng: number; nextId: number; paused: boolean; flight: Flight; wreck: Wreck | null;
  craft: Craft; rings: Ring[]; collected: number; nextRing: number;
  asteroids: Asteroid[]; nextAsteroid: number;
  // `faultSince` is the tick the open fault began, null while the engine is fine.
  fault: Fault | null; faultSince: number | null; nextFault: number; dial: number; malfunction: number;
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
    tick: 0, rng: seed, nextId: 0, paused: false, flight: 'flying', wreck: null,
    craft: { x: 0, y: 0, vx: 0, vy: 0, driftX: 0, driftY: 0 }, rings: [], collected: 0, nextRing: SECOND,
    asteroids: [], nextAsteroid: FIRST_ASTEROID,
    fault: null, faultSince: null, nextFault: FIRST_FAULT, dial: 0.5, malfunction: 0,
    breaks: 0, fixes: 0, settings, events: [],
  };
}

// A fresh flight that keeps the generator moving and takes the director's current counts as its baseline.
export function restartWorld(world: World, direction: CockpitDirection, settings: CockpitSettings = world.settings): World {
  return { ...createWorld(world.rng, settings), breaks: direction.breaks, fixes: direction.fixes };
}

export function pauseWorld(world: World, paused: boolean): World {
  return world.flight !== 'flying' ? world : { ...world, paused };
}

// `asked` is a kind the director chose; otherwise one of the kinds this flight allows.
function breakSomething(world: World, rng: Rng, events: WorldEvent[], asked: FaultKind | null = null): Fault {
  const colour = rng.pick(PART_COLOURS);
  const kind = asked ?? rng.pick(world.settings.faults.length ? world.settings.faults : DEFAULT_SETTINGS.faults);
  let fault: Fault;
  if (kind === 'pressure') {
    // The target is always well away from where the dial sits, so there is something to do.
    const target = world.dial < 0.5 ? rng.between(0.65, 0.95) : rng.between(0.05, 0.35);
    fault = { kind, colour, target, heldTicks: 0 };
  } else if (kind === 'fetch') {
    fault = { kind, colour, object: rng.pick(FETCH_OBJECTS) };
  } else {
    fault = kind === 'loose' ? { kind, colour, code: Array.from({ length: world.settings.codeLength }, () => 1 + Math.floor(rng.next() * PART_COLOURS.length)), entered: 0 }
      : { kind, colour, hunt: rng.pick(HUNT_COLOURS) };
  }
  events.push(fault.kind === 'fetch' ? { kind: 'fault', fault: kind, colour, object: fault.object } : { kind: 'fault', fault: kind, colour });
  return fault;
}

type Engine = Pick<World, 'fault' | 'faultSince' | 'dial' | 'malfunction' | 'nextFault'> & { gap: CockpitSettings['faultGap'] };

function fixed(engine: Engine, tick: number, rng: Rng, events: WorldEvent[]) {
  engine.fault = null;
  engine.faultSince = null;
  engine.malfunction = 0;
  engine.nextFault = tick + Math.round(rng.between(engine.gap.min, engine.gap.max) * SECOND);
  events.push({ kind: 'fixed', malfunction: 0 });
}

// Anything that is not the repair the fault needs does nothing, and says so.
function repair(engine: Engine, action: RepairAction, tick: number, rng: Rng, events: WorldEvent[]) {
  const fault = engine.fault;
  if (action.kind === 'dial') {
    engine.dial = action.level;
    return;
  }
  if (action.kind === 'object') {
    if (fault?.kind === 'fetch' && fault.object === action.object) fixed(engine, tick, rng, events);
    else events.push({ kind: 'no-effect' });
    return;
  }
  if (action.kind === 'tighten' && fault?.kind === 'loose') {
    // A coloured button is a digit of the reset code. A wrong one starts the code again (counting as its first digit if it is).
    const digit = PART_COLOURS.indexOf(action.colour) + 1;
    const right = digit === fault.code[fault.entered];
    const entered = right ? fault.entered + 1 : digit === fault.code[0] ? 1 : 0;
    events.push({ kind: 'code', entered, outcome: right ? 'right' : 'wrong' });
    if (entered === fault.code.length) fixed(engine, tick, rng, events);
    else engine.fault = { ...fault, entered };
  } else if (action.kind === 'part' && fault?.kind === 'worn' && action.colour === fault.hunt) {
    fixed(engine, tick, rng, events);
  } else {
    events.push({ kind: 'no-effect' });
  }
}

// How hard an open fault shoves the craft: 0 with none, then growing for as long as it stays open.
export function unrest(world: Pick<World, 'fault' | 'faultSince' | 'tick'>): number {
  if (!world.fault || world.faultSince === null) return 0;
  return Math.min(MAX_UNREST, 1 + (world.tick - world.faultSince) / UNREST_EVERY);
}

function fly(craft: Craft, pilot: Inputs['pilot'], drift: number, tick: number, rng: Rng): Craft {
  // The more the engine shoves the craft, the less the stick can do about it.
  const grip = drift > 1 ? Math.max(MIN_GRIP, 1 - GRIP_LOSS * (drift - 1)) : 1;
  const next = { ...craft };
  // Each second an engine that needs repair picks a new direction to shove the craft in.
  if (tick % SECOND === 0) {
    next.driftX = drift ? rng.between(-1, 1) * 0.55 * drift : 0;
    next.driftY = drift ? rng.between(-1, 1) * 0.4 * drift : 0;
  }
  const clamp = (v: number) => Math.max(-1, Math.min(1, Number.isFinite(v) ? v : 0));
  const targetX = clamp(pilot.x) * MAX_SPEED * grip + next.driftX;
  const targetY = clamp(pilot.y) * MAX_SPEED * grip + next.driftY;
  next.vx += (targetX - next.vx) * Math.min(1, RESPONSE * DT);
  next.vy += (targetY - next.vy) * Math.min(1, RESPONSE * DT);
  next.x = Math.max(-1, Math.min(1, next.x + next.vx * DT));
  next.y = Math.max(-1, Math.min(1, next.y + next.vy * DT));
  return next;
}

export function stepWorld(world: World, inputs: Inputs, direction: CockpitDirection): World {
  if (world.paused || world.flight !== 'flying') return world.events.length ? { ...world, events: [] } : world;
  const rng = new Rng(world.rng);
  const tick = world.tick + 1;
  const events: WorldEvent[] = [];
  const engine: Engine = { fault: world.fault, faultSince: world.faultSince, dial: world.dial, malfunction: world.malfunction, nextFault: world.nextFault, gap: world.settings.faultGap };

  // The director can fix everything at once, or break something right now.
  if (direction.fixes > world.fixes) {
    engine.fault = null;
    engine.faultSince = null;
    engine.malfunction = 0;
    engine.nextFault = tick + engine.gap.min * SECOND;
    events.push({ kind: 'fixed', malfunction: 0 });
  }
  const asked = direction.breaks > world.breaks;
  if ((asked || tick >= engine.nextFault) && !engine.fault) {
    engine.fault = breakSomething({ ...world, dial: engine.dial }, rng, events, asked ? direction.breakKind ?? null : null);
    engine.faultSince = tick;
  }
  for (const action of inputs.actions) repair(engine, action, tick, rng, events);
  if (engine.fault?.kind === 'pressure') {
    const held = Math.abs(engine.dial - engine.fault.target) <= DIAL_TOLERANCE ? engine.fault.heldTicks + 1 : 0;
    if (held >= DIAL_HOLD) fixed(engine, tick, rng, events);
    else engine.fault = { ...engine.fault, heldTicks: held };
  }
  // The longer a fault stays open the worse the malfunction; the moment it is fixed the craft calms down.
  const level = engine.fault && engine.faultSince !== null ? Math.min(MAX_MALFUNCTION, 1 + Math.floor((tick - engine.faultSince) / WORSE_EVERY)) : 0;
  if (level > engine.malfunction) events.push({ kind: 'worse', malfunction: level });
  engine.malfunction = level;
  if (inputs.horn) events.push({ kind: 'horn' });

  // The craft only gets shoved around while a repair is due; once the engine is right it flies true.
  const craft = fly(world.craft, inputs.pilot, unrest({ fault: engine.fault, faultSince: engine.faultSince, tick }), tick, rng);
  const speed = engine.fault ? FAULT_SPEED : 1;
  let nextId = world.nextId;
  let nextRing = world.nextRing;
  let nextAsteroid = world.nextAsteroid;
  let collected = world.collected;
  let hit = false;
  const rings: Ring[] = [];
  for (const ring of world.rings) {
    const z = ring.z - RING_SPEED * speed * DT;
    if (z > 0) { rings.push({ ...ring, z }); continue; }
    const through = Math.hypot(ring.x - craft.x, ring.y - craft.y) < RING_RADIUS;
    if (through) collected += 1;
    events.push({ kind: through ? 'ring' : 'missed' });
  }
  const asteroids: Asteroid[] = [];
  for (const rock of world.asteroids) {
    const z = rock.z - RING_SPEED * speed * DT;
    if (z > 0) { asteroids.push({ ...rock, z }); continue; }
    if (Math.hypot(rock.x - craft.x, rock.y - craft.y) < ASTEROID_RADIUS + CRAFT_RADIUS) hit = true;
  }
  const flightTicks = world.settings.seconds * SECOND;
  // Nothing appears that could not reach the craft before the flight ends.
  const reachTicks = Math.ceil(SECOND / (RING_SPEED * speed));
  const reachable = tick + reachTicks <= flightTicks;
  // A new arrival keeps away from anything of the other kind that reaches the craft about the same time.
  const clear = (x: number, y: number, others: { x: number; y: number; z: number }[]) =>
    others.every(other => Math.abs(other.z - 1) > ARRIVAL_WINDOW || Math.hypot(other.x - x, other.y - y) > KEEP_APART);
  if (tick >= nextRing && reachable) {
    // Each ring appears somewhere new: the pilot has to steer to every one.
    const last = rings.at(-1);
    const fresh = (x: number, y: number) => Math.hypot(x - craft.x, y - craft.y) > RING_SHIFT && (!last || Math.hypot(x - last.x, y - last.y) > RING_SHIFT);
    let x = rng.between(-0.75, 0.75), y = rng.between(-0.75, 0.75);
    for (let attempt = 0; attempt < 12 && !(fresh(x, y) && clear(x, y, asteroids)); attempt++) { x = rng.between(-0.75, 0.75); y = rng.between(-0.75, 0.75); }
    rings.push({ id: nextId++, x, y, z: 1 });
    nextRing = tick + Math.round(RING_EVERY / speed);
  }
  if (tick >= nextAsteroid && reachable) {
    let x = rng.between(-1, 1), y = rng.between(-1, 1);
    for (let attempt = 0; attempt < 5 && !clear(x, y, rings); attempt++) { x = rng.between(-1, 1); y = rng.between(-1, 1); }
    if (clear(x, y, rings)) asteroids.push({ id: nextId++, x, y, z: 1 });
    nextAsteroid = tick + world.settings.asteroidGap * SECOND;
  }
  // A fault left open past its fuse blows up the engine.
  const blown = engine.fault !== null && engine.faultSince !== null && tick - engine.faultSince >= fuseSeconds(world.settings, engine.fault.kind) * SECOND;
  const wreck: Wreck | null = hit ? 'asteroid' : blown ? 'engine' : null;
  const flight: Flight = wreck ? 'crashed' : tick >= flightTicks ? 'docked' : 'flying';
  if (wreck) events.push({ kind: 'crash', wreck });
  if (flight === 'docked') events.push({ kind: 'landed' });

  return {
    ...world, fault: engine.fault, faultSince: engine.faultSince, dial: engine.dial, malfunction: engine.malfunction, nextFault: engine.nextFault,
    tick, rng: rng.state, nextId, craft, rings, asteroids, collected, nextRing, nextAsteroid, flight, wreck,
    breaks: direction.breaks, fixes: direction.fixes, events,
  };
}

export function secondsLeft(world: World): number {
  return Math.max(0, Math.ceil((world.settings.seconds * SECOND - world.tick) / SECOND));
}

// Seconds until an open fault blows up the engine, or null while the engine is fine.
export function fuseLeft(world: Pick<World, 'fault' | 'faultSince' | 'tick' | 'settings'>): number | null {
  if (!world.fault || world.faultSince === null) return null;
  return Math.max(0, fuseSeconds(world.settings, world.fault.kind) - (world.tick - world.faultSince) / SECOND);
}

// How close the dial is to the pressure target, for the gauges and the pilot's phone.
export function closeness(world: World): number | null {
  if (world.fault?.kind !== 'pressure') return null;
  return Math.max(0, 1 - Math.abs(world.dial - world.fault.target));
}
