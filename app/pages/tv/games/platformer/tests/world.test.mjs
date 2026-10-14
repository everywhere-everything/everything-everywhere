import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorld, stepWorld, spawn, pauseWorld, restartWorld, PLATFORMS, platformsAt, starsAt, overlaps } from '../../../../../../dist/platformer/world.js';
const neutral = { move: 0, jump: false, run: false };
function ticks(world, count, input = neutral) {
  for (let i = 0; i < count; i++) world = stepWorld(world, { p: input });
  return world;
}
function withPlayer(player) { return { ...createWorld(), players: { p: player }, active: ['p'] }; }

test('fixed input replay produces exactly identical world state', () => {
  const replay = () => {
    let world = createWorld();
    for (let tick = 0; tick < 900; tick++) world = stepWorld(world, { p: { move: tick % 200 < 130 ? 1 : -1, jump: tick % 90 < 35, run: tick % 2 === 0 } });
    return world;
  };
  assert.deepEqual(replay(), replay());
});
test('gravity rests on the floor without sinking', () => {
  const world = ticks(createWorld(), 400);
  assert.equal(world.players.p.y, 576);
  assert.equal(world.players.p.grounded, true);
  assert.equal(world.players.p.vy, 0);
});
test('jump rises, lands, and holding jump cannot cause repeat jumps', () => {
  let world = ticks(createWorld(), 1);
  world = ticks(world, 25, { ...neutral, jump: true });
  assert.ok(world.players.p.y < 500);
  world = ticks(world, 200, { ...neutral, jump: true });
  assert.equal(world.players.p.y, 576);
  assert.equal(world.players.p.grounded, true);
  world = ticks(world, 1);
  world = ticks(world, 1, { ...neutral, jump: true });
  assert.ok(world.players.p.vy < 0);
});
test('releasing jump makes a shorter hop', () => {
  let held = ticks(createWorld(), 1); let released = held;
  held = ticks(held, 25, { ...neutral, jump: true });
  released = ticks(released, 1, { ...neutral, jump: true });
  released = ticks(released, 24);
  assert.ok(held.players.p.y < released.players.p.y);
});
test('coyote time permits a jump just after leaving an edge', () => {
  const p = { ...spawn('p'), x: 390, y: 575, grounded: false, coyote: 5 };
  const world = ticks(withPlayer(p), 1, { ...neutral, jump: true });
  assert.ok(world.players.p.vy < 0);
});
test('a buffered jump fires after landing', () => {
  const p = { ...spawn('p'), y: 575, vy: 200, grounded: false, coyote: 0 };
  let world = ticks(withPlayer(p), 1, { ...neutral, jump: true });
  assert.equal(world.players.p.grounded, true);
  world = ticks(world, 1, { ...neutral, jump: true });
  assert.ok(world.players.p.vy < 0);
});
test('platform tops, undersides and sides remain solid', () => {
  const platform = PLATFORMS[3];
  const landing = ticks(withPlayer({ ...spawn('p'), x: 280, y: 475, vy: 250, grounded: false, coyote: 0 }), 1);
  assert.equal(landing.players.p.y, platform.y - 44);
  const head = ticks(withPlayer({ ...spawn('p'), x: 280, y: 545, vy: -500, grounded: false, coyote: 0 }), 1);
  assert.equal(head.players.p.y, platform.y + platform.h);
  const side = ticks(withPlayer({ ...spawn('p'), x: 209, y: 510, vx: 330, grounded: false, coyote: 0 }), 1, { move: 1, jump: false, run: true });
  const moved = platformsAt(1)[3];
  assert.equal(side.players.p.x, moved.x - 30);
  assert.equal(overlaps(side.players.p, moved), false);
});
test('falling into a gap respawns without losing shared stars', () => {
  const initial = { ...withPlayer({ ...spawn('p'), x: 410, y: 810 }), collected: [0] };
  const world = ticks(initial, 1);
  assert.equal(world.players.p.rescues, 1);
  assert.equal(world.players.p.x, 65);
  assert.deepEqual(world.collected, [0]);
});
test('players move independently, up to four active players', () => {
  let world = createWorld();
  const input = { a: { move: 1, jump: true, run: true }, b: { move: -1, jump: false, run: false } };
  for (let i = 0; i < 10; i++) world = stepWorld(world, input);
  assert.ok(world.players.a.vx > 0 && world.players.b.vx < 0);
  assert.ok(world.players.a.y < world.players.b.y);
  assert.equal(world.players.b.grounded, true);
  world = stepWorld(world, { a: neutral, b: neutral, c: neutral, d: neutral, e: neutral });
  assert.equal(world.active.length, 4);
});
test('pause freezes simulation, restart resets state, malformed movement stays finite', () => {
  const paused = pauseWorld(ticks(createWorld(), 10), true);
  assert.equal(ticks(paused, 100), paused);
  const restarted = restartWorld({ ...paused, collected: [1, 2], won: true });
  assert.equal(restarted.tick, 0);
  assert.equal(restarted.paused, false);
  assert.deepEqual(restarted.collected, []);
  const sanitized = ticks(restarted, 1, { ...neutral, move: NaN });
  assert.ok(Number.isFinite(sanitized.players.p.x));
});
test('all active players must reach the goal; finished state is stable', () => {
  const initial = { ...createWorld(), players: { a: { ...spawn('a'), x: 1195 }, b: spawn('b') } };
  const input = { a: neutral, b: neutral };
  let world = stepWorld(initial, input);
  assert.equal(world.won, false);
  world.players.b = { ...world.players.b, x: 1200 };
  world = stepWorld(world, input);
  assert.equal(world.won, true);
  assert.equal(stepWorld(world, input), world);
});

test('the real level can be crossed using only movement and jump inputs', () => {
  let world = ticks(createWorld(), 1);
  const step = (move = 0, jump = false) => {
    world = stepWorld(world, { p: { move, jump, run: true } });
  };
  const moveTo = x => {
    for (let i = 0; i < 1000 && world.players.p.x < x; i++) step(1);
    assert.ok(world.players.p.x >= x);
  };
  const leapTo = x => {
    for (let i = 0; i < 1000; i++) {
      step(world.players.p.x < x ? 1 : 0, true);
      if (i > 3 && world.players.p.grounded) break;
    }
    step();
    assert.equal(world.players.p.grounded, true);
  };
  moveTo(180); leapTo(300);
  moveTo(365); leapTo(530);
  moveTo(580); leapTo(770);
  moveTo(810); leapTo(1030);
  moveTo(1200);
  for (let i = 0; i < 150; i++) step();
  assert.equal(world.won, true);
  assert.equal(world.players.p.rescues, 0);
  assert.ok(world.collected.length >= 3);
});

test('players face the way they last moved and ignore stick drift', () => {
  const start = withPlayer(spawn('p'));

  const left = ticks(start, 10, { move: -1, jump: false, run: false });
  const drift = ticks(left, 10, { move: 0.1, jump: false, run: false });
  const right = ticks(drift, 10, { move: 0.6, jump: false, run: false });

  assert.equal(start.players.p.facing, 'right');
  assert.equal(drift.players.p.facing, 'left');
  assert.equal(right.players.p.facing, 'right');
});

test('floating platforms sway back and forth while the ground stays put', () => {
  const ticks = [0, 150, 300, 450, 600];

  const xs = ticks.map(tick => platformsAt(tick).map(p => p.x));
  const stars = ticks.map(tick => starsAt(tick)[0].x - platformsAt(tick)[3].x);

  assert.deepEqual(xs[0], PLATFORMS.map(p => p.x));
  assert.deepEqual(xs.map(x => x.slice(0, 3)), ticks.map(() => PLATFORMS.slice(0, 3).map(p => p.x)));
  assert.equal(xs[1][3], PLATFORMS[3].x + 45);
  assert.equal(xs[3][3], PLATFORMS[3].x - 45);
  assert.equal(xs[4][3], xs[0][3]);
  assert.ok(stars.every(offset => offset === stars[0]));
});

test('a player standing on a swaying platform is carried with it', () => {
  const platform = PLATFORMS[3];
  const player = { ...spawn('p'), x: platform.x + 60, y: platform.y - 44 };
  const world = withPlayer(player);

  const later = ticks(world, 150);

  assert.equal(later.players.p.grounded, true);
  assert.equal(later.players.p.y, platform.y - 44);
  assert.ok(Math.abs(later.players.p.x - (player.x + 45)) < 0.5);
});
