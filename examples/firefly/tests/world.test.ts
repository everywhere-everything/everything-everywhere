import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorld, stepWorld, restartWorld, GOAL, JAR, type World, type NetInput } from '../src/world.ts';
import type { FireflyDirection } from '../../../shared/protocol.ts';

const CALM: FireflyDirection = { rain: false, owl: false, only: null, releases: 0 };

function run(world: World, ticks: number, inputs: (world: World) => Record<string, NetInput>, direction = CALM): World {
  return Array.from({ length: ticks }).reduce<World>(state => stepWorld(state, inputs(state), direction), world);
}

// A world with one gold firefly hovering at a known spot, far from everything else.
function withFirefly(colour: 'gold' | 'blue' = 'gold'): World {
  const world = createWorld(7);
  return { ...world, fireflies: [{ id: 99, x: 400, y: 300, heading: 0, colour, escaping: false }] };
}

const swishAt = (x: number, y: number) => () => ({ a: { x, y, swish: true } });

test('the same inputs replay to the same garden', () => {
  const inputs = (world: World) => ({ a: { x: 300 + (world.tick % 200) * 3, y: 300, swish: world.tick % 50 === 0 } });

  const first = run(createWorld(3), 600, inputs);
  const second = run(createWorld(3), 600, inputs);

  assert.deepEqual(first, second);
});

test('a swish over a firefly puts it in the jar', () => {
  const world = withFirefly();

  const after = run(world, 1, swishAt(400, 300));

  assert.deepEqual(after.jar, ['gold']);
  assert.equal(after.fireflies.some(f => f.id === 99), false);
  assert.deepEqual(after.events, [{ kind: 'catch', player: 'a', colour: 'gold' }]);
  assert.equal(after.nets.a.lastCatch, 'gold');
});

test('a net held still does not catch', () => {
  const world = withFirefly();

  const after = run(world, 1, () => ({ a: { x: 400, y: 300, swish: false } }));

  assert.deepEqual(after.jar, []);
});

test('a fast sweep catches without pressing anything', () => {
  const world = withFirefly();
  const sweep = (state: World) => ({ a: { x: 250 + state.tick * 15, y: 300, swish: false } });

  const after = run(world, 12, sweep);

  assert.deepEqual(after.jar, ['gold']);
});

test('the wrong colour giggles away when the director asks for another', () => {
  const world = withFirefly('blue');

  const after = run(world, 1, swishAt(400, 300), { ...CALM, only: 'gold' });

  assert.deepEqual(after.jar, []);
  assert.deepEqual(after.events, [{ kind: 'wrong-colour', player: 'a', colour: 'blue' }]);
});

test('swinging while the owl watches lets one firefly out of the jar', () => {
  const world = { ...withFirefly(), jar: ['pink', 'green'] as World['jar'] };

  const after = run(world, 1, swishAt(400, 300), { ...CALM, owl: true });

  assert.deepEqual(after.jar, ['pink']);
  assert.deepEqual(after.events, [{ kind: 'hoot', player: 'a', lost: 'green' }]);
  assert.ok(after.fireflies.some(f => f.escaping && f.colour === 'green' && f.x === JAR.x));
});

test('the owl hoots at most once every two seconds', () => {
  const world = { ...withFirefly(), jar: ['pink', 'green', 'gold'] as World['jar'] };

  const after = run(world, 100, swishAt(400, 300), { ...CALM, owl: true });

  assert.equal(after.jar.length, 2);
});

test('each director release lets six more fireflies out', () => {
  const world = createWorld(5);

  const after = run(world, 1, () => ({}), { ...CALM, releases: 2 });

  assert.equal(after.fireflies.length, world.fireflies.length + 12);
  assert.equal(after.releases, 2);
});

test('the jar filling to the goal wins, and the world then rests', () => {
  const world = { ...withFirefly(), jar: Array(GOAL - 1).fill('gold') as World['jar'] };

  const won = run(world, 1, swishAt(400, 300));
  const later = run(won, 10, swishAt(400, 300));

  assert.equal(won.won, true);
  assert.deepEqual(won.events.at(-1), { kind: 'won' });
  assert.equal(later.tick, won.tick);
});

test('restarting empties the jar and counts only releases from then on', () => {
  const world = { ...withFirefly(), jar: ['gold'] as World['jar'], releases: 3 };

  const restarted = restartWorld(world, 0);
  const released = run(restarted, 1, () => ({}), { ...CALM, releases: 1 });

  assert.deepEqual(restarted.jar, []);
  assert.equal(released.fireflies.length, restarted.fireflies.length + 6);
});

test('at most four players hold nets', () => {
  const inputs = () => Object.fromEntries(['a', 'b', 'c', 'd', 'e'].map(id => [id, { x: 100, y: 100, swish: false }]));

  const after = run(createWorld(), 2, inputs);

  assert.deepEqual(after.active, ['a', 'b', 'c', 'd']);
});
