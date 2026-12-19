import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorld, stepWorld, restartWorld, pauseWorld, closeness, fuseLeft, secondsLeft, unrest, FLIGHT_SECONDS, DEFAULT_SETTINGS, MAX_UNREST, type Fault, type Inputs, type World } from '../tv/src/world.ts';
import { FETCH_OBJECTS } from '#shared/protocol.ts';
import { lighten } from '../tv/src/render.ts';
import type { CockpitDirection, RepairAction } from '#shared/protocol.ts';

const CALM: CockpitDirection = { pilot: 'left', breaks: 0, fixes: 0 };
const STILL: Inputs = { pilot: { x: 0, y: 0 }, actions: [], horn: false };

function run(world: World, ticks: number, inputs: (world: World) => Inputs = () => STILL, direction = CALM): World {
  return Array.from({ length: ticks }).reduce<World>(state => stepWorld(state, inputs(state), direction), world);
}

function withFault(fault: Fault, malfunction = 1): World {
  return { ...createWorld(5), fault, faultSince: 0, malfunction, nextFault: Infinity, nextAsteroid: Infinity };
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

// The keys 1 to 4 are the coloured buttons in part order.
const key = (digit: number): RepairAction => ({ kind: 'tighten', colour: (['red', 'yellow', 'green', 'blue'] as const)[digit - 1] });

test('a loose part is fixed by entering its five-digit reset code', () => {
  const world = withFault({ kind: 'loose', colour: 'blue', code: [3, 1, 4, 4, 2], entered: 0 }, 2);

  const four = [3, 1, 4, 4].reduce((state, digit) => act(state, key(digit)), world);
  const five = act(four, key(2));

  assert.equal(four.fault?.kind === 'loose' && four.fault.entered, 4);
  assert.equal(five.fault, null);
  assert.equal(five.malfunction, 0);
  assert.deepEqual(five.events.map(event => event.kind), ['code', 'fixed']);
});

test('a wrong digit starts the reset code again, counting as its first digit when it is one', () => {
  const world = withFault({ kind: 'loose', colour: 'blue', code: [3, 1, 4, 4, 2], entered: 0 });

  const wrong = act(act(act(world, key(3)), key(1)), key(2));
  const restart = act(act(world, key(3)), key(3));

  assert.equal(wrong.fault?.kind === 'loose' && wrong.fault.entered, 0);
  assert.deepEqual(wrong.events, [{ kind: 'code', entered: 0, outcome: 'wrong' }]);
  assert.equal(restart.fault?.kind === 'loose' && restart.fault.entered, 1);
});

test('a reset code or the pressure left for 15 seconds blows up the engine and ends the flight', () => {
  const loose = withFault({ kind: 'loose', colour: 'red', code: [1, 1, 1, 1, 1], entered: 0 });
  const pressure = withFault({ kind: 'pressure', colour: 'red', target: 0.9, heldTicks: 0 });

  const almost = run(loose, 15 * 120 - 1);
  const blown = run(loose, 15 * 120);
  const pressureBlown = run(pressure, 15 * 120);

  assert.equal(almost.flight, 'flying');
  assert.equal(blown.flight, 'crashed');
  assert.equal(blown.wreck, 'engine');
  assert.deepEqual(blown.events.filter(event => event.kind === 'crash'), [{ kind: 'crash', wreck: 'engine' }]);
  assert.equal(pressureBlown.wreck, 'engine');
});

test('camera jobs get 30 seconds before the engine blows up', () => {
  const worn = withFault({ kind: 'worn', colour: 'red', hunt: 'red' });

  const at20 = run(worn, 20 * 120);
  const at30 = run(worn, 30 * 120);

  assert.equal(at20.flight, 'flying');
  assert.equal(fuseLeft(at20), 10);
  assert.equal(at30.wreck, 'engine');
});

test('fixing in time stops the fuse', () => {
  const world = withFault({ kind: 'loose', colour: 'red', code: [2, 2, 2, 2, 2], entered: 0 });

  const fixedInTime = [2, 2, 2, 2, 2].reduce((state, digit) => act(state, key(digit)), run(world, 14 * 120));
  const later = run({ ...fixedInTime, nextFault: Infinity }, 10 * 120);

  assert.equal(fuseLeft(fixedInTime), null);
  assert.equal(later.flight, 'flying');
});

test('a worn part is fixed by showing a new part of its colour', () => {
  const world = withFault({ kind: 'worn', colour: 'yellow', hunt: 'yellow' });

  const after = act(world, { kind: 'part', colour: 'yellow' });

  assert.equal(after.fault, null);
});

test('a part that needs swapping is fixed by showing the object asked for', () => {
  const world = withFault({ kind: 'fetch', colour: 'red', object: 'banana' });

  const after = act(world, { kind: 'object', object: 'banana' });

  assert.equal(after.fault, null);
  assert.deepEqual(after.events.map(event => event.kind), ['fixed']);
});

test('showing another object than the one asked for does nothing', () => {
  const world = withFault({ kind: 'fetch', colour: 'red', object: 'banana' });

  const after = act(world, { kind: 'object', object: 'cup' });

  assert.equal(after.malfunction, 1);
  assert.deepEqual(after.fault, world.fault);
  assert.deepEqual(after.events, [{ kind: 'no-effect' }]);
});

test('an object shown when nothing needs fetching changes nothing', () => {
  const world = withFault({ kind: 'worn', colour: 'red', hunt: 'red' });

  const after = act(world, { kind: 'object', object: 'cup' });

  assert.deepEqual(after.fault, world.fault);
  assert.deepEqual(after.events, [{ kind: 'no-effect' }]);
});

test('a fetch breakdown names the object in its event', () => {
  const settings = { ...DEFAULT_SETTINGS, faults: ['fetch' as const], faultGap: { min: 1, max: 1 } };
  const world = restartWorld(createWorld(8), CALM, settings);

  const later = run(world, 10 * 120);

  const fault = later.fault;
  assert.equal(fault?.kind, 'fetch');
  assert.ok(fault?.kind === 'fetch' && FETCH_OBJECTS.includes(fault.object));
});

test('the wrong colour, or the right colour the wrong way, does nothing and costs nothing', () => {
  const world = withFault({ kind: 'worn', colour: 'yellow', hunt: 'yellow' });

  const after = act(world, { kind: 'tighten', colour: 'red' }, { kind: 'part', colour: 'green' }, { kind: 'tighten', colour: 'yellow' });

  assert.equal(after.malfunction, 1);
  assert.deepEqual(after.fault, world.fault);
  assert.deepEqual(after.events, [{ kind: 'no-effect' }, { kind: 'no-effect' }, { kind: 'no-effect' }]);
});

test('pressing when nothing is broken does nothing either', () => {
  const world = { ...createWorld(5), nextFault: Infinity };

  const after = act(world, { kind: 'tighten', colour: 'red' });

  assert.equal(after.malfunction, 0);
  assert.deepEqual(after.events, [{ kind: 'no-effect' }]);
});

test('pressure is fixed by holding the dial near the target for a second', () => {
  const world = withFault({ kind: 'pressure', colour: 'green', target: 0.8, heldTicks: 0 });

  const near = act(world, { kind: 'dial', level: 0.78 });
  const held = run(near, 120);

  assert.ok(near.fault);
  assert.equal(held.fault, null);
});

test('turning the dial the wrong way is not punished, and the gauge shows how close it is', () => {
  const world = withFault({ kind: 'pressure', colour: 'green', target: 0.9, heldTicks: 0 });

  const away = act(act(world, { kind: 'dial', level: 0.2 }), { kind: 'dial', level: 0.1 });

  assert.equal(away.malfunction, 1);
  assert.ok(away.fault);
  assert.ok(Math.abs(closeness(away)! - 0.2) < 1e-9);
});

test('a craft that needs a repair drifts even when the pilot holds still', () => {
  const calm = run({ ...createWorld(5), nextFault: Infinity }, 240);
  const broken = run(withFault({ kind: 'worn', colour: 'red', hunt: 'red' }), 240);

  assert.equal(Math.hypot(calm.craft.x, calm.craft.y), 0);
  assert.ok(Math.hypot(broken.craft.x, broken.craft.y) > 0.1);
});

test('once the repair is done the craft stops drifting and the shaking stops', () => {
  const broken = withFault({ kind: 'worn', colour: 'red', hunt: 'red' }, 3);

  const mended = act(broken, { kind: 'part', colour: 'red' });
  const later = run(mended, 240);

  assert.equal(mended.malfunction, 0);
  assert.equal(Math.hypot(later.craft.x, later.craft.y), 0);
});

test('the longer a fault stays open, the worse the malfunction gets, up to the limit', () => {
  const world = withFault({ kind: 'worn', colour: 'red', hunt: 'red' });

  const early = run(world, 2 * 120);
  const later = run(world, 8 * 120);
  const latest = run(world, 30 * 120);

  assert.equal(early.malfunction, 1);
  assert.equal(later.malfunction, 2);
  assert.equal(latest.malfunction, 3);
});

test('the unrest keeps growing while a fault is open, and is gone when it is fixed', () => {
  const world = withFault({ kind: 'worn', colour: 'red', hunt: 'red' });

  const levels = [0, 4, 12, 60].map(seconds => unrest({ ...world, tick: seconds * 120 }));
  const fixed = act(run(world, 600), { kind: 'part', colour: 'red' });

  assert.deepEqual(levels.map(level => Math.round(level * 100) / 100), [1, 2, 4, MAX_UNREST]);
  assert.equal(unrest(fixed), 0);
});

test('an open fault shoves the craft harder the longer it stays open', () => {
  const push = (since: number, seed: number) => {
    const world = { ...withFault({ kind: 'worn', colour: 'red', hunt: 'red' }), rng: seed, tick: 60 * 120, faultSince: since };
    const after = run(world, 120);
    return Math.hypot(after.craft.x, after.craft.y);
  };
  const seeds = [1, 2, 3, 4, 5, 6, 7, 8];

  const fresh = seeds.map(seed => push(60 * 120, seed)).reduce((a, b) => a + b);
  const old = seeds.map(seed => push(60 * 120 - 20 * 120, seed)).reduce((a, b) => a + b);

  assert.ok(old > fresh * 1.5);
});

test('the stick has less grip while the engine is shoving the craft', () => {
  const steer: Inputs = { ...STILL, pilot: { x: 1, y: 0 } };
  const fresh = { ...withFault({ kind: 'worn', colour: 'red', hunt: 'red' }), tick: 100, faultSince: 99 };
  const old = { ...fresh, faultSince: 99 - 20 * 120 };
  const fine = { ...createWorld(5), nextFault: Infinity, nextAsteroid: Infinity };

  const fineSpeed = run(fine, 30, () => steer).craft.vx;
  const oldSpeed = run({ ...old, craft: { ...old.craft, driftX: 0 } }, 1, () => steer).craft.vx;

  assert.ok(fineSpeed > 0);
  assert.ok(oldSpeed < fineSpeed);
});

test('an asteroid that reaches the craft ends the flight', () => {
  const world = { ...createWorld(5), nextFault: Infinity, nextAsteroid: Infinity, asteroids: [{ id: 1, x: 0.05, y: 0, z: 0.0005 }] };

  const after = stepWorld(world, STILL, CALM);

  assert.equal(after.flight, 'crashed');
  assert.deepEqual(after.events.map(event => event.kind), ['crash']);
});

test('an asteroid that the craft has steered clear of does no harm', () => {
  const world = { ...createWorld(5), nextFault: Infinity, nextAsteroid: Infinity, asteroids: [{ id: 1, x: 0.6, y: 0, z: 0.0005 }] };

  const after = stepWorld(world, STILL, CALM);

  assert.equal(after.flight, 'flying');
  assert.equal(after.asteroids.length, 0);
});

test('a crashed flight stands still and cannot be paused', () => {
  const crashed = { ...createWorld(5), flight: 'crashed' as const };

  const after = stepWorld(crashed, { ...STILL, horn: true }, CALM);

  assert.equal(after.tick, 0);
  assert.equal(pauseWorld(crashed, true).paused, false);
});

test('asteroids keep coming and never sit where a ring is about to arrive', () => {
  let world = { ...createWorld(11), nextFault: Infinity };
  let seen = 0;

  for (let i = 0; i < 60 * 120; i++) {
    world = stepWorld(world, STILL, CALM);
    if (world.flight === 'crashed') break;
    for (const rock of world.asteroids.filter(each => each.z > 0.97)) {
      seen += 1;
      for (const ring of world.rings.filter(each => Math.abs(each.z - rock.z) < 0.2)) assert.ok(Math.hypot(ring.x - rock.x, ring.y - rock.y) > 0.3);
    }
  }

  assert.ok(seen > 0);
});

// Steer straight at the nearest ring, paying no attention to asteroids.
const chase = (world: World): Inputs => {
  const ring = world.rings[0];
  if (!ring) return STILL;
  const toward = (d: number) => Math.max(-1, Math.min(1, d * 6));
  return { ...STILL, pilot: { x: toward(ring.x - world.craft.x), y: toward(ring.y - world.craft.y) } };
};

test('a fault left open makes hitting an asteroid more likely', () => {
  const outcome = (broken: boolean, seed: number) => {
    let world: World = { ...createWorld(seed), nextFault: Infinity };
    if (broken) world = { ...world, fault: { kind: 'worn', colour: 'red', hunt: 'red' }, faultSince: 0, malfunction: 1 };
    for (let i = 0; i < FLIGHT_SECONDS * 120 && world.flight === 'flying'; i++) world = stepWorld(world, chase(world), CALM);
    return world.flight;
  };
  const seeds = Array.from({ length: 30 }, (_, i) => i + 1);

  const calmCrashes = seeds.filter(seed => outcome(false, seed) === 'crashed').length;
  const shakingCrashes = seeds.filter(seed => outcome(true, seed) === 'crashed').length;

  assert.ok(calmCrashes < seeds.length / 3);
  assert.ok(shakingCrashes > calmCrashes);
});

test('the flight ends after two minutes with the rings that were gathered', () => {
  const almost = run({ ...createWorld(6), nextFault: Infinity, nextAsteroid: Infinity }, FLIGHT_SECONDS * 120 - 1, chase);
  const world = stepWorld(almost, chase(almost), CALM);

  assert.equal(almost.flight, 'flying');
  assert.equal(secondsLeft(almost), 1);
  assert.equal(world.flight, 'docked');
  assert.equal(secondsLeft(world), 0);
  assert.ok(world.collected > 20);
  assert.ok(world.events.some(event => event.kind === 'landed'));
});

test('no ring appears that could not be reached before the flight ends', () => {
  const settings = { ...DEFAULT_SETTINGS, seconds: 3 };

  const world = run({ ...restartWorld(createWorld(6), CALM, settings), nextAsteroid: Infinity }, 3 * 120);

  assert.equal(world.rings.length, 0);
  assert.equal(world.flight, 'docked');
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

test('holding still catches no rings: each ring appears away from the last one and from the craft', () => {
  const seeds = [1, 2, 3, 4, 5, 6, 7, 8];

  const flights = seeds.map(seed => run({ ...createWorld(seed), nextFault: Infinity, nextAsteroid: Infinity }, 60 * 120));

  assert.deepEqual(flights.map(world => world.collected), seeds.map(() => 0));
});

test('the settings choose the reset code\'s length, the fuses and how often asteroids come', () => {
  const settings = { ...DEFAULT_SETTINGS, faults: ['loose' as const], fuse: { quick: 20, search: 40 }, codeLength: 4, asteroidGap: 3 };
  const world = { ...createWorld(9, settings), nextFault: 1 };

  const broken = run(world, 2);
  const almost = run(broken, 20 * 120 - 3);
  const afterFirstAsteroid = run({ ...createWorld(9, settings), nextFault: Infinity }, 6 * 120);

  assert.equal(broken.fault?.kind === 'loose' && broken.fault.code.length, 4);
  assert.equal(almost.flight, 'flying');
  assert.equal(run(almost, 2).wreck, 'engine');
  assert.equal(afterFirstAsteroid.nextAsteroid - afterFirstAsteroid.tick, 3 * 120);
});

test('the director can break a chosen kind, even one this flight leaves out', () => {
  const world = { ...createWorld(4, { ...DEFAULT_SETTINGS, faults: ['loose' as const] }), nextFault: Infinity };

  const broken = stepWorld(world, STILL, { ...CALM, breaks: 1, breakKind: 'fetch' });
  const any = stepWorld(world, STILL, { ...CALM, breaks: 1 });

  assert.equal(broken.fault?.kind, 'fetch');
  assert.equal(any.fault?.kind, 'loose');
});
