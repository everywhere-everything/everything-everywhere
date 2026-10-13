import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorld, stepWorld, restartWorld, closeness, secondsLeft, FLIGHT_SECONDS, DEFAULT_SETTINGS, type Fault, type Inputs, type World } from '../src/world.ts';
import { FETCH_OBJECTS } from '../../../shared/protocol.ts';
import { lighten } from '../src/render.ts';
import type { CockpitDirection, RepairAction } from '../../../shared/protocol.ts';

const CALM: CockpitDirection = { pilot: 'left', breaks: 0, fixes: 0 };
const STILL: Inputs = { pilot: { x: 0, y: 0 }, actions: [], horn: false };

function run(world: World, ticks: number, inputs: (world: World) => Inputs = () => STILL, direction = CALM): World {
  return Array.from({ length: ticks }).reduce<World>(state => stepWorld(state, inputs(state), direction), world);
}

function withFault(fault: Fault, malfunction = 0): World {
  return { ...createWorld(5), fault, malfunction, nextFault: Infinity };
}

const act = (world: World, ...actions: RepairAction[]) => stepWorld(world, { ...STILL, actions }, CALM);

test('the same inputs replay to the same flight', () => {
  const inputs = (world: World): Inputs => ({
    pilot: { x: Math.sin(world.tick / 50), y: Math.cos(world.tick / 70) },
    actions: world.tick % 400 === 0 ? [{ kind: 'tighten', colour: 'red' }] : [], horn: false,
  });

  const first = run(createWorld(3), 3000, inputs);
  const second = run(createWorld(3), 3000, inputs);

  assert.deepEqual(first, second);
});

test('something breaks by itself after a while', () => {
  const world = createWorld(9);

  const later = run(world, 8 * 120);

  assert.ok(later.fault);
});

test('the director can break something at once, and fix everything at once', () => {
  const world = { ...createWorld(2), malfunction: 2 };

  const broken = stepWorld(world, STILL, { ...CALM, breaks: 1 });
  const mended = stepWorld(broken, STILL, { ...CALM, breaks: 1, fixes: 1 });

  assert.ok(broken.fault);
  assert.equal(mended.fault, null);
  assert.equal(mended.malfunction, 0);
});

test('a loose part is fixed by pressing its colour three times', () => {
  const world = withFault({ kind: 'loose', colour: 'blue', turnsLeft: 3 }, 2);

  const twice = act(act(world, { kind: 'tighten', colour: 'blue' }), { kind: 'tighten', colour: 'blue' });
  const thrice = act(twice, { kind: 'tighten', colour: 'blue' });

  assert.equal(twice.fault?.kind === 'loose' && twice.fault.turnsLeft, 1);
  assert.equal(thrice.fault, null);
  assert.equal(thrice.malfunction, 1);
  assert.deepEqual(thrice.events.map(event => event.kind), ['tighten', 'fixed']);
});

test('a worn part is fixed by showing a new part of its colour', () => {
  const world = withFault({ kind: 'worn', colour: 'yellow' });

  const after = act(world, { kind: 'part', colour: 'yellow' });

  assert.equal(after.fault, null);
});

test('a part that needs swapping is fixed by showing the object asked for', () => {
  const world = withFault({ kind: 'fetch', colour: 'red', object: 'banana' });

  const after = act(world, { kind: 'object', object: 'banana' });

  assert.equal(after.fault, null);
  assert.deepEqual(after.events.map(event => event.kind), ['fixed']);
});

test('showing another object than the one asked for is a wrong repair', () => {
  const world = withFault({ kind: 'fetch', colour: 'red', object: 'banana' });

  const after = act(world, { kind: 'object', object: 'cup' });

  assert.equal(after.malfunction, 1);
  assert.deepEqual(after.fault, world.fault);
});

test('an object shown when nothing needs fetching changes nothing', () => {
  const world = withFault({ kind: 'worn', colour: 'red' });

  const after = act(world, { kind: 'object', object: 'cup' });

  assert.equal(after.malfunction, 0);
  assert.deepEqual(after.fault, world.fault);
});

test('a fetch breakdown names the object in its event', () => {
  const settings = { ...DEFAULT_SETTINGS, faults: ['fetch' as const], faultGap: { min: 1, max: 1 } };
  const world = restartWorld(createWorld(8), CALM, settings);

  const later = run(world, 10 * 120);

  const fault = later.fault;
  assert.equal(fault?.kind, 'fetch');
  assert.ok(fault?.kind === 'fetch' && FETCH_OBJECTS.includes(fault.object));
});

test('the wrong colour makes the craft malfunction, up to the limit', () => {
  const world = withFault({ kind: 'worn', colour: 'yellow' });

  const after = act(world, { kind: 'tighten', colour: 'red' }, { kind: 'part', colour: 'green' }, { kind: 'tighten', colour: 'red' }, { kind: 'tighten', colour: 'red' });

  assert.equal(after.malfunction, 3);
  assert.ok(after.fault);
});

test('the right colour fixed the wrong way does nothing at all', () => {
  const world = withFault({ kind: 'worn', colour: 'yellow' });

  const after = act(world, { kind: 'tighten', colour: 'yellow' });

  assert.equal(after.malfunction, 0);
  assert.deepEqual(after.events, [{ kind: 'no-effect', colour: 'yellow' }]);
});

test('pressure is fixed by holding the dial near the target for a second', () => {
  const world = withFault({ kind: 'pressure', colour: 'green', target: 0.8, startDistance: 0.3, heldTicks: 0, overshot: false });

  const near = act(world, { kind: 'dial', level: 0.78 });
  const held = run(near, 120);

  assert.ok(near.fault);
  assert.equal(held.fault, null);
});

test('turning the dial far the wrong way counts as one wrong move until it comes back', () => {
  const world = withFault({ kind: 'pressure', colour: 'green', target: 0.9, startDistance: 0.4, heldTicks: 0, overshot: false });

  const away = act(act(world, { kind: 'dial', level: 0.2 }), { kind: 'dial', level: 0.1 });
  const back = act(act(away, { kind: 'dial', level: 0.6 }), { kind: 'dial', level: 0.1 });

  assert.equal(away.malfunction, 1);
  assert.equal(back.malfunction, 2);
  assert.ok(Math.abs(closeness(back)! - 0.2) < 1e-9);
});

test('a craft that needs a repair drifts even when the pilot holds still', () => {
  const calm = run({ ...createWorld(5), nextFault: Infinity }, 240);
  const broken = run(withFault({ kind: 'worn', colour: 'red' }), 240);

  assert.equal(Math.hypot(calm.craft.x, calm.craft.y), 0);
  assert.ok(Math.hypot(broken.craft.x, broken.craft.y) > 0.1);
});

test('once the repair is done the craft stops drifting, even while it still shakes', () => {
  const world = { ...createWorld(5), malfunction: 3, calmAt: Infinity, nextFault: Infinity };

  const later = run(world, 240);

  assert.equal(Math.hypot(later.craft.x, later.craft.y), 0);
});

test('with nothing left to fix, the shaking eases off one level at a time', () => {
  const world = { ...createWorld(4), malfunction: 2, calmAt: 10, nextFault: Infinity };

  const later = run(world, 10 * 120 + 20);

  assert.equal(later.malfunction, 0);
});

test('the flight ends after two minutes with the rings that were gathered', () => {
  // Steer straight at the nearest ring.
  const chase = (world: World): Inputs => {
    const ring = world.rings[0];
    if (!ring) return STILL;
    const toward = (d: number) => Math.max(-1, Math.min(1, d * 6));
    return { ...STILL, pilot: { x: toward(ring.x - world.craft.x), y: toward(ring.y - world.craft.y) } };
  };

  const almost = run({ ...createWorld(6), nextFault: Infinity }, FLIGHT_SECONDS * 120 - 1, chase);
  const world = stepWorld(almost, chase(almost), CALM);

  assert.equal(almost.landed, false);
  assert.equal(secondsLeft(almost), 1);
  assert.equal(world.landed, true);
  assert.equal(secondsLeft(world), 0);
  assert.ok(world.collected > 20);
  assert.ok(world.events.some(event => event.kind === 'landed'));
});

test('no ring appears that could not be reached before the flight ends', () => {
  const settings = { ...DEFAULT_SETTINGS, seconds: 3 };

  const world = run(restartWorld(createWorld(6), CALM, settings), 3 * 120);

  assert.equal(world.rings.length, 0);
  assert.equal(world.landed, true);
});

test('a restart keeps the director counts so old presses do not fire again', () => {
  const world = createWorld(1);

  const restarted = restartWorld(world, { pilot: 'right', breaks: 4, fixes: 2 });
  const stepped = stepWorld(restarted, STILL, { pilot: 'right', breaks: 4, fixes: 2 });

  assert.equal(stepped.fault, null);
  assert.equal(stepped.collected, 0);
});

test('a plan can set the length of the flight and which breakdowns happen', () => {
  const settings = { ...DEFAULT_SETTINGS, seconds: 30, faults: ['loose' as const], faultGap: { min: 1, max: 1 } };
  let world = restartWorld(createWorld(8), { pilot: 'left', breaks: 0, fixes: 0 }, settings);
  const kinds = new Set<string>();

  for (let i = 0; i < 40 * 120; i++) {
    world = stepWorld(world, STILL, CALM);
    if (world.fault) { kinds.add(world.fault.kind); world = { ...world, fault: null, nextFault: world.tick + 60 }; }
  }

  assert.deepEqual([...kinds], ['loose']);
  assert.equal(world.settings.seconds, 30);
});

test('the sky of a world is lightened towards white for the far end of the window', () => {
  assert.equal(lighten('#000000', 0.5), '#808080');
  assert.equal(lighten('#0b1026', 0), '#0b1026');
  assert.equal(lighten('orange', 0.5), lighten('#141a33', 0.5));
});
