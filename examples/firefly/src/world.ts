// Firefly Jar rules: a pure fixed-tick simulation. Input layers turn controller motion into net positions;
// rendering, sound and controller feedback read the world and its events but never change it.
import { FIREFLY_COLOURS, MAX_PLAYERS } from '../../../shared/protocol.ts';
import type { FireflyColour, FireflyDirection } from '../../../shared/protocol.ts';

export const WIDTH = 1280;
export const HEIGHT = 720;
export const DT = 1 / 120;
// The default jar size; a game plan may set another.
export const GOAL = 20;
export type FireflySettings = { goal: number };
export const DEFAULT_SETTINGS: FireflySettings = { goal: GOAL };
// Fireflies keep to the garden above the bushes.
export const GARDEN = { left: 70, right: 1210, top: 70, bottom: 540 };
export const JAR = { x: 640, y: 560, w: 120, h: 150 };
// A net catches when it moves faster than this (pixels a second) or the player presses catch.
export const SWING_SPEED = 900;
export const CATCH_RADIUS = { clear: 62, rain: 42 };
const MIN_FLYING = 7;
const SPAWN_EVERY = 150; // ticks
const RELEASE_COUNT = 6;
const HOOT_COOLDOWN = 240;

export type Firefly = { id: number; x: number; y: number; heading: number; colour: FireflyColour; escaping: boolean };
export type Net = {
  x: number; y: number; speed: number; catches: number;
  lastCatch: FireflyColour | null; lastCatchTick: number;
};
// `x`, `y` is where the player is aiming; `swish` is a catch button or a sharp flick of the controller.
export type NetInput = { x: number; y: number; swish: boolean };
export type WorldEvent =
  | { kind: 'catch'; player: string; colour: FireflyColour }
  | { kind: 'wrong-colour'; player: string; colour: FireflyColour }
  | { kind: 'hoot'; player: string; lost: FireflyColour | null }
  | { kind: 'won' };
export type World = {
  tick: number; rng: number; nextId: number; paused: boolean; won: boolean;
  fireflies: Firefly[]; nets: Record<string, Net>; active: string[];
  jar: FireflyColour[]; releases: number; lastHoot: number;
  // What happened during the most recent step, for sound and controller feedback.
  settings: FireflySettings;
  events: WorldEvent[];
};

// mulberry32: a small seeded generator, so a replay of the same inputs gives the same garden.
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
  pick<T>(items: readonly T[]): T { return items[Math.floor(this.next() * items.length)]; }
}

function spawn(world: World, rng: Rng): Firefly {
  // Fireflies rise out of the bushes along the bottom of the garden.
  const firefly: Firefly = {
    id: world.nextId++, x: GARDEN.left + rng.next() * (GARDEN.right - GARDEN.left), y: GARDEN.bottom - rng.next() * 40,
    heading: -Math.PI / 2 + (rng.next() - 0.5), colour: rng.pick(FIREFLY_COLOURS), escaping: false,
  };
  return firefly;
}

export function createWorld(seed = 1, settings: FireflySettings = DEFAULT_SETTINGS): World {
  const world: World = {
    tick: 0, rng: seed, nextId: 0, paused: false, won: false, fireflies: [], nets: {}, active: [],
    jar: [], releases: 0, lastHoot: -HOOT_COOLDOWN, settings, events: [],
  };
  const rng = new Rng(seed);
  for (let i = 0; i < MIN_FLYING; i++) {
    const firefly = spawn(world, rng);
    firefly.y = GARDEN.top + rng.next() * (GARDEN.bottom - GARDEN.top);
    world.fireflies.push(firefly);
  }
  world.rng = rng.state;
  return world;
}

// `releases` is the director's count at the restart, so only later releases spawn fireflies.
export function restartWorld(world: World, releases: number, settings: FireflySettings = world.settings): World {
  return { ...createWorld(world.rng, settings), releases };
}

export function pauseWorld(world: World, paused: boolean): World {
  return world.paused === paused ? world : { ...world, paused };
}

const SPEEDS: Record<FireflyColour, number> = { gold: 70, blue: 90, pink: 60, green: 110 };

function fly(firefly: Firefly, rng: Rng, rain: boolean, nets: Net[]): Firefly {
  if (firefly.escaping) return { ...firefly, x: firefly.x + Math.cos(firefly.heading) * 420 * DT, y: firefly.y + Math.sin(firefly.heading) * 420 * DT };
  let heading = firefly.heading + (rng.next() - 0.5) * 0.25;
  // Steer back into the garden; in the rain, settle low under the leaves.
  const top = rain ? GARDEN.bottom - 110 : GARDEN.top;
  const towards = (x: number, y: number) => Math.atan2(y - firefly.y, x - firefly.x);
  if (firefly.x < GARDEN.left || firefly.x > GARDEN.right || firefly.y < top || firefly.y > GARDEN.bottom) {
    const target = towards((GARDEN.left + GARDEN.right) / 2, (top + GARDEN.bottom) / 2);
    heading += Math.atan2(Math.sin(target - heading), Math.cos(target - heading)) * 0.08;
  }
  // Shy of a net that swings close by.
  for (const net of nets) {
    const distance = Math.hypot(net.x - firefly.x, net.y - firefly.y);
    if (distance < 140 && net.speed > SWING_SPEED / 2) {
      const away = towards(net.x, net.y) + Math.PI;
      heading += Math.atan2(Math.sin(away - heading), Math.cos(away - heading)) * 0.05;
    }
  }
  const speed = SPEEDS[firefly.colour] * (rain ? 0.5 : 1);
  return { ...firefly, heading, x: firefly.x + Math.cos(heading) * speed * DT, y: firefly.y + Math.sin(heading) * speed * DT };
}

function escapeFrom(x: number, y: number, rng: Rng, id: number, colour: FireflyColour): Firefly {
  return { id, x, y, colour, escaping: true, heading: -Math.PI / 2 + (rng.next() - 0.5) * 1.6 };
}

export function stepWorld(world: World, inputs: Record<string, NetInput>, direction: FireflyDirection): World {
  if (world.paused || world.won) return world.events.length ? { ...world, events: [] } : world;
  const rng = new Rng(world.rng);
  const events: WorldEvent[] = [];
  const tick = world.tick + 1;
  let nextId = world.nextId;
  // The first four players to move join; ids sort into player numbers.
  const active = [...new Set([...world.active, ...Object.keys(inputs).sort()])].slice(0, MAX_PLAYERS);
  const nets: Record<string, Net> = {};
  for (const id of active) {
    const old = world.nets[id];
    const input = inputs[id];
    const x = Math.max(0, Math.min(WIDTH, Number.isFinite(input?.x) ? input.x : old?.x ?? WIDTH / 2));
    const y = Math.max(0, Math.min(HEIGHT, Number.isFinite(input?.y) ? input.y : old?.y ?? HEIGHT / 2));
    const moved = old ? Math.hypot(x - old.x, y - old.y) / DT : 0;
    nets[id] = {
      x, y, speed: old ? old.speed * 0.7 + moved * 0.3 : 0,
      catches: old?.catches ?? 0, lastCatch: old?.lastCatch ?? null, lastCatchTick: old?.lastCatchTick ?? -1,
    };
  }
  let fireflies = world.fireflies.map(f => fly(f, rng, direction.rain, Object.values(nets)))
    .filter(f => !f.escaping || (f.y > -40 && f.x > -40 && f.x < WIDTH + 40));
  let jar = world.jar;
  let lastHoot = world.lastHoot;
  const radius = direction.rain ? CATCH_RADIUS.rain : CATCH_RADIUS.clear;

  for (const id of active) {
    const net = nets[id];
    const swinging = net.speed > SWING_SPEED || inputs[id]?.swish === true;
    if (!swinging) continue;
    // While the owl watches, any swing wakes it: it hoots, and one firefly slips out of the jar.
    if (direction.owl) {
      if (tick - lastHoot >= HOOT_COOLDOWN) {
        lastHoot = tick;
        const lost = jar.at(-1) ?? null;
        if (lost) {
          jar = jar.slice(0, -1);
          fireflies = [...fireflies, escapeFrom(JAR.x, JAR.y - JAR.h / 2, rng, nextId++, lost)];
        }
        events.push({ kind: 'hoot', player: id, lost });
      }
      continue;
    }
    const caught = fireflies.find(f => !f.escaping && Math.hypot(f.x - net.x, f.y - net.y) < radius);
    if (!caught) continue;
    if (direction.only && caught.colour !== direction.only) {
      // Not the colour the director asked for: it giggles and darts away.
      fireflies = fireflies.map(f => (f === caught ? { ...f, heading: Math.atan2(f.y - net.y, f.x - net.x), x: f.x + (f.x - net.x) * 0.6, y: f.y + (f.y - net.y) * 0.6 } : f));
      events.push({ kind: 'wrong-colour', player: id, colour: caught.colour });
      continue;
    }
    fireflies = fireflies.filter(f => f !== caught);
    jar = [...jar, caught.colour];
    nets[id] = { ...net, catches: net.catches + 1, lastCatch: caught.colour, lastCatchTick: tick };
    events.push({ kind: 'catch', player: id, colour: caught.colour });
  }

  const draft: World = { ...world, nextId };
  const flying = fireflies.filter(f => !f.escaping).length;
  if (flying < MIN_FLYING && tick % SPAWN_EVERY === 0) fireflies = [...fireflies, spawn(draft, rng)];
  for (let i = world.releases; i < direction.releases; i++) {
    for (let n = 0; n < RELEASE_COUNT; n++) fireflies = [...fireflies, spawn(draft, rng)];
  }
  const won = jar.length >= world.settings.goal;
  if (won) events.push({ kind: 'won' });
  return {
    ...world, tick, rng: rng.state, nextId: draft.nextId, fireflies, nets, active, jar, won,
    releases: Math.max(world.releases, direction.releases), lastHoot, events,
  };
}
