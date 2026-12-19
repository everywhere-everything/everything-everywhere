import test from 'node:test';
import assert from 'node:assert/strict';
import { bossesAt, walkersAt as menAt, spawnerRect, HEARTS, createWorld, stepWorld, spawn, pauseWorld, restartWorld, nextLevel, LEVELS, PLATFORMS, platformsAt, starsAt, ballsAt, walkersAt, overlaps } from '../../../../../../dist/platformer/world.js';
import { PLATFORMER_LEVELS } from '../../../../../shared/platformer-levels.ts';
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

// Level 2, from a child's drawing: vacuum cleaners in the ground and balls swinging from the ceiling.
function onSecondLevel(player, extra = {}) { return { ...createWorld(1), players: { p: player }, active: ['p'], ...extra }; }

test('a vacuum cleaner carries whoever stands on it up, to its limit', () => {
  const world = onSecondLevel({ ...spawn('p'), x: 310 });

  const rising = ticks(world, 120);
  const top = ticks(rising, 300);

  assert.ok(rising.lifts[0] > 130 && rising.lifts[0] < 150);
  assert.equal(rising.players.p.grounded, true);
  assert.ok(Math.abs(rising.players.p.y - (620 - rising.lifts[0] - 44)) < 0.01);
  assert.equal(top.lifts[0], 200);
  assert.equal(top.players.p.y, 620 - 200 - 44);
  assert.equal(top.lifts[1], 0);
});

test('an empty vacuum cleaner sinks back into the ground', () => {
  const world = onSecondLevel({ ...spawn('p'), x: 100 }, { lifts: [100, 0] });

  const later = ticks(world, 120);
  const settled = ticks(later, 300);

  assert.ok(later.lifts[0] > 5 && later.lifts[0] < 15);
  assert.equal(settled.lifts[0], 0);
});

test('a player walking off a raised vacuum cleaner falls to the ground beside it', () => {
  const world = onSecondLevel({ ...spawn('p'), x: 310 });
  let up = ticks(world, 300);

  for (let i = 0; i < 300; i++) up = stepWorld(up, { p: { move: -1, jump: false, run: true } });

  assert.equal(up.players.p.grounded, true);
  assert.equal(up.players.p.y, 576);
  assert.equal(up.players.p.rescues, 0);
});

test('a swinging ball hangs straight down at the start and returns after a full swing', () => {
  const [first, second] = LEVELS[1].balls;

  const start = ballsAt(0, 1);
  const half = ballsAt(first.period / 2, 1);
  const whole = ballsAt(first.period, 1);

  assert.deepEqual([start[0].x, start[0].y], [first.pivot, first.length]);
  assert.deepEqual([start[1].x, start[1].y], [second.pivot, second.length]);
  assert.deepEqual(half[0], start[0]);
  assert.deepEqual(whole[0], start[0]);
  assert.ok(ballsAt(first.period / 4, 1)[0].x > first.pivot + 150);
  assert.ok(ballsAt((first.period * 3) / 4, 1)[0].x < first.pivot - 150);
});

test('touching a swinging ball sends a player back to the start, keeping the shared diamonds', () => {
  const ball = ballsAt(1, 1)[0];
  const player = { ...spawn('p'), x: ball.x - 15, y: ball.y - 22, grounded: false };
  const world = onSecondLevel(player, { collected: [2] });

  const after = stepWorld(world, { p: neutral });

  assert.equal(after.players.p.rescues, 1);
  assert.equal(after.players.p.x, 65);
  assert.equal(after.players.p.y, 576);
  assert.deepEqual(after.collected, [2]);
});

test('a player just outside a ball is not hit, and no ball reaches the ground', () => {
  const ball = ballsAt(1, 1)[0];
  const near = onSecondLevel({ ...spawn('p'), x: ball.x + ball.radius + 5, y: ball.y - 22, grounded: false });

  const after = stepWorld(near, { p: neutral });
  let lowest = 0;
  for (let tick = 0; tick < 1320; tick++) for (const b of ballsAt(tick, 1)) lowest = Math.max(lowest, b.y + b.radius);

  assert.equal(after.players.p.rescues, 0);
  assert.ok(lowest < 576, `the lowest ball reaches ${lowest}`);
});

test('a restart plays the same level again, and a finished level leads to the next, then the first', () => {
  const second = { ...createWorld(1), players: { p: spawn('p') }, active: ['p'], tick: 90, lifts: [50, 0] };

  const again = restartWorld(second);
  const wrapped = nextLevel({ ...second, level: LEVELS.length - 1 });
  const advanced = nextLevel(createWorld());

  assert.equal(again.level, 1);
  assert.deepEqual(again.lifts, [0, 0]);
  assert.equal(again.tick, 0);
  assert.equal(advanced.level, 1);
  assert.equal(wrapped.level, 0);
});

test('level 2 can be won with synthetic input: ride the second vacuum cleaner and jump to the flag ledge', () => {
  let world = onSecondLevel(spawn('p'));
  const step = (move, jump = false) => { world = stepWorld(world, { p: { move, jump, run: true } }); };

  for (let i = 0; i < 5; i++) step(0);
  while (world.players.p.x < 930) step(1);
  while (world.lifts[1] < 260) step(0);
  let leaping = false;
  for (let i = 0; i < 400 && !(world.players.p.grounded && world.players.p.x > 1050); i++) {
    leaping ||= world.players.p.x >= 1000;
    step(1, leaping);
  }
  for (let i = 0; i < 400 && !world.won; i++) step(1);

  assert.equal(world.won, true);
  assert.equal(world.players.p.rescues, 0);
  assert.ok(world.collected.length >= 1);
});

test('the first level has no vacuum cleaners or balls, so it plays as before', () => {
  assert.deepEqual([LEVELS[0].lifts, LEVELS[0].balls], [[], []]);
  assert.deepEqual(createWorld().lifts, []);
  assert.deepEqual(ballsAt(100), []);
});

// The fourth level, from a second child's drawing: a spiky ball over a long ledge, little men on the ground, vacuum cleaners.
function onFourthLevel(player, extra = {}) { return { ...createWorld(3), players: { p: player }, active: ['p'], ...extra }; }

test('a little man paces along the ground, turning round at each end', () => {
  const [man] = LEVELS[3].walkers;

  const start = walkersAt(0, 3)[0];
  const quarter = walkersAt(man.period / 4, 3)[0];
  const half = walkersAt(man.period / 2, 3)[0];
  const back = walkersAt(man.period, 3)[0];
  const returning = walkersAt((man.period * 3) / 4, 3)[0];

  assert.equal(start.x, man.x);
  assert.equal(half.x, man.x + man.travel);
  assert.equal(back.x, man.x);
  assert.equal(start.y + start.h, 620);
  assert.deepEqual([quarter.facing, returning.facing], ['right', 'left']);
});

test('touching a little man sends a player back to the start, and a jump over him does not', () => {
  const man = walkersAt(1, 3)[0];
  const touching = onFourthLevel({ ...spawn('p'), x: man.x - 10, y: 576 });
  const above = onFourthLevel({ ...spawn('p'), x: man.x - 10, y: man.y - 44 - 6, grounded: false });

  const hit = stepWorld(touching, { p: neutral });
  const clear = stepWorld(above, { p: neutral });

  assert.equal(hit.players.p.rescues, 1);
  assert.equal(hit.players.p.x, 65);
  assert.equal(clear.players.p.rescues, 0);
});

const HOLES = [[170, 260], [760, 850]];
const nearHole = p => HOLES.some(([from, to]) => from - (p.x + p.w) < 30 && from - (p.x + p.w) > -10 && p.x < to);
const nearMan = (world, p, reach) => walkersAt(world.tick, 3).some(m => m.x - (p.x + p.w) < reach && m.x + m.w > p.x - 30);

test('level 4 can be won on the ground with synthetic input: jump the holes, wait for the men, ride over the vacuum cleaners', () => {
  // Recorded from a bot that looks 140 ticks ahead; [input, ticks]. Waiting lets a man pass.
  const run = { move: 1, jump: false, run: true }, jump = { move: 1, jump: true, run: true };
  const stages = [[neutral, 70], [jump, 40], [run, 32], [neutral, 396], [jump, 40], [neutral, 132], [jump, 40], [run, 24], [neutral, 36], [jump, 40], [neutral, 192], [jump, 40], [neutral, 12], [run, 28], [jump, 40], [run, 88]];
  let world = onFourthLevel(spawn('p'));

  for (const [input, ticks] of stages) for (let i = 0; i < ticks; i++) world = stepWorld(world, { p: input });

  assert.equal(world.won, true);
  assert.equal(world.players.p.rescues, 0);
});

test('falling into a hole in the fourth level sends a player back to the start', () => {
  let world = onFourthLevel({ ...spawn('p'), x: 200, y: 560, grounded: false });

  for (let i = 0; i < 120 && !world.players.p.rescues; i++) world = stepWorld(world, { p: neutral });

  assert.equal(world.players.p.rescues, 1);
  assert.equal(world.players.p.x, 65);
});

test('level 4 can be won over the ledge with synthetic input: the first vacuum cleaner, the ball, then the flag', () => {
  let world = onFourthLevel(spawn('p'));
  const step = (move, jump = false, run = true) => { world = stepWorld(world, { p: { move, jump, run } }); };

  for (let i = 0; i < 180; i++) step(0, false, false);
  while (world.players.p.x < 350) step(1, nearHole(world.players.p));
  while (world.lifts[0] < 220) step(0, false, false);
  let leaping = false;
  for (let i = 0; i < 400 && !(world.players.p.grounded && world.players.p.x > 560 && world.players.p.y + world.players.p.h <= 400.5); i++) {
    leaping ||= world.players.p.x >= 390;
    step(1, leaping);
  }
  const onTheLedge = world.players.p.y + world.players.p.h === 400;
  while (world.players.p.x < 1100 && !world.players.p.rescues) step(1);
  for (let i = 0; i < 1500 && !world.won && !world.players.p.rescues; i++) {
    const p = world.players.p;
    step(1, nearMan(world, p, 70));
  }

  assert.equal(onTheLedge, true);
  assert.equal(world.won, true);
  assert.equal(world.players.p.rescues, 0);
  assert.ok(world.collected.length >= 2);
});

test('the fourth level has the spiky ball over its ledge and never lets it reach the ground', () => {
  let lowest = 0;
  for (let tick = 0; tick < 1200; tick++) for (const ball of ballsAt(tick, 3)) lowest = Math.max(lowest, ball.y + ball.radius);

  assert.equal(LEVELS[3].balls.length, 1);
  assert.ok(lowest < 576, `the lowest ball reaches ${lowest}`);
  assert.equal(nextLevel(createWorld(1)).level, 2);
  assert.equal(nextLevel(createWorld(2)).level, 3);
  assert.equal(nextLevel(createWorld(4)).level, 5);
  assert.equal(nextLevel(createWorld(5)).level, 0);
});

// The third level, from a third drawing: a spiky ball swinging low over the ground, three little men walking the whole room, and a small platform.
function onThirdLevel(player) { return { ...createWorld(2), players: { p: player }, active: ['p'] }; }

test('level 3 can be won with synthetic input: waiting for the ball and men, then jumping them', () => {
  // Recorded from a bot that looks 160 ticks ahead; [input, ticks].
  const run = { move: 1, jump: false, run: true }, jump = { move: 1, jump: true, run: true };
  const stages = [[neutral, 20], [jump, 40], [run, 24], [neutral, 48], [run, 4], [jump, 40], [neutral, 48], [jump, 40], [neutral, 36], [run, 28], [neutral, 36], [jump, 40], [run, 195]];
  let world = onThirdLevel(spawn('p'));

  for (const [input, ticks] of stages) for (let i = 0; i < ticks; i++) world = stepWorld(world, { p: input });

  assert.equal(world.won, true);
  assert.equal(world.players.p.rescues, 0);
});

test('level 3 has three little men who start apart and walk the whole room', () => {
  const starts = walkersAt(0, 2).map(m => m.x);
  let left = Infinity, right = 0;

  for (let tick = 0; tick < 1500; tick++) for (const m of walkersAt(tick, 2)) { left = Math.min(left, m.x); right = Math.max(right, m.x + m.w); }

  assert.equal(starts.length, 3);
  assert.equal(new Set(starts).size, 3);
  assert.ok(left < 160 && right > 1000, `they walk from ${left} to ${right}`);
});

test('landing on a little man in level 3 bounces a player, and touching him from the side sends them back', () => {
  const man = walkersAt(1, 2)[0];
  const above = onThirdLevel({ ...spawn('p'), x: man.x - 3, y: man.y - 44 + 3, vy: 200, grounded: false });
  const beside = onThirdLevel({ ...spawn('p'), x: man.x - 20, y: 576 });

  const landed = stepWorld(above, { p: neutral });
  const touched = stepWorld(beside, { p: neutral });

  assert.ok(landed.players.p.vy < 0);
  assert.equal(landed.players.p.rescues, 0);
  assert.deepEqual(landed.gone, [man.index]);
  assert.equal(walkersAt(2, 2, landed.gone).length, 2);
  assert.deepEqual(restartWorld(landed).gone, []);
  assert.equal(touched.players.p.rescues, 1);
});

test('the swinging ball in level 3 sends a player back to the start', () => {
  const ball = ballsAt(1, 2)[0];
  const before = onThirdLevel({ ...spawn('p'), x: ball.x - 15, y: ball.y - 22, grounded: false });

  const hit = stepWorld({ ...before, tick: 1 }, { p: neutral });

  assert.equal(hit.players.p.rescues, 1);
  assert.equal(hit.players.p.x, 65);
});

test('the small platform in level 3 is solid and out of reach of the ball', () => {
  let world = { ...createWorld(2), players: { p: { ...spawn('p'), x: 1040, y: 400, grounded: false } }, active: ['p'] };

  for (let i = 0; i < 600; i++) world = stepWorld(world, { p: neutral });

  assert.equal(world.players.p.y + world.players.p.h, 520);
  assert.equal(world.players.p.rescues, 0);
});

test('the director offers every level the platformer has', () => {
  assert.equal(PLATFORMER_LEVELS.length, LEVELS.length);
});

// The fifth level: a boss with a club and a purple box that sends out little men. The sixth: three bosses.
function onLevel(level, player, extra = {}) { return { ...createWorld(level), players: { p: player }, active: ['p'], ...extra }; }
const boss = (tick, level = 4, index = 0) => bossesAt(tick, level)[index];

test('the boss walks, raises his club, slams it on the ground on both sides of him, and rests', () => {
  const states = [0, 239, 240, 299, 300, 317, 318, 419].map(tick => boss(tick).state);
  const slam = boss(300);

  assert.deepEqual(states, ['walking', 'walking', 'raising', 'raising', 'slamming', 'slamming', 'resting', 'resting']);
  assert.equal(slam.strike.length, 2);
  assert.ok(slam.strike[0].x < slam.x && slam.strike[1].x >= slam.x + slam.w);
  assert.deepEqual(boss(10).strike, []);
  assert.deepEqual(bossesAt(0, 3), []);
});

test('a new player has three hearts, and every boss and the purple box have their full strength', () => {
  const world = onLevel(4, spawn('p'));
  const six = createWorld(5);

  assert.equal(world.players.p.hearts, HEARTS);
  assert.deepEqual(world.bossHealth, [8]);
  assert.equal(world.spawnerHealth, 30);
  assert.deepEqual(six.bossHealth, [10, 10, 10]);
  assert.equal(six.spawnerHealth, 0);
  assert.deepEqual(createWorld(3).bossHealth, []);
});

test('landing on the boss takes strength off him and bounces the player, but not twice at once', () => {
  const b = boss(101);
  const above = onLevel(4, { ...spawn('p'), x: b.x + 20, y: b.y - 44 + 3, vy: 200, grounded: false }, { tick: 100 });

  const landed = stepWorld(above, { p: neutral });
  const again = stepWorld(landed, { p: neutral });

  assert.deepEqual(landed.bossHealth, [7]);
  assert.ok(landed.players.p.vy < 0);
  assert.equal(landed.players.p.hearts, HEARTS);
  assert.deepEqual(again.bossHealth, [7]);
});

test('touching the boss from the side takes a heart, and a player cannot be hit again straight away', () => {
  const b = boss(101);
  const beside = onLevel(4, { ...spawn('p'), x: b.x - 20, y: 576 }, { tick: 100 });

  const hit = stepWorld(beside, { p: neutral });
  const next = stepWorld({ ...hit, players: { p: { ...hit.players.p, x: b.x - 20, y: 576, vx: 0, vy: 0 } } }, { p: neutral });

  assert.equal(hit.players.p.hearts, HEARTS - 1);
  assert.equal(hit.players.p.rescues, 0);
  assert.equal(next.players.p.hearts, HEARTS - 1);
});

test('the slam takes a heart from a player on the ground near him and not from one in the air', () => {
  const b = boss(300);
  const standing = onLevel(4, { ...spawn('p'), x: b.x - 150, y: 576 }, { tick: 299 });
  const jumping = onLevel(4, { ...spawn('p'), x: b.x - 150, y: 440, grounded: false }, { tick: 299 });

  const hurt = stepWorld(standing, { p: neutral });
  const safe = stepWorld(jumping, { p: neutral });

  assert.equal(hurt.players.p.hearts, HEARTS - 1);
  assert.equal(safe.players.p.hearts, HEARTS);
});

test('a player with no hearts left goes back to the start with three hearts and a moment of safety, and the boss keeps his lost strength', () => {
  const b = boss(101);
  const last = onLevel(4, { ...spawn('p'), x: b.x - 20, y: 576, hearts: 1 }, { tick: 100, bossHealth: [5] });

  const sent = stepWorld(last, { p: neutral });

  assert.equal(sent.players.p.rescues, 1);
  assert.equal(sent.players.p.x, 65);
  assert.equal(sent.players.p.hearts, HEARTS);
  assert.ok(sent.players.p.hurt > 0);
  assert.deepEqual(sent.bossHealth, [5]);
});

test('the boss level is won when his strength is gone, and he is then gone too', () => {
  const b = boss(101);
  const lastHit = onLevel(4, { ...spawn('p'), x: b.x + 20, y: b.y - 44 + 3, vy: 200, grounded: false }, { tick: 100, bossHealth: [1] });

  const won = stepWorld(lastHit, { p: neutral });

  assert.deepEqual(won.bossHealth, [0]);
  assert.equal(won.won, true);
  assert.deepEqual(bossesAt(2, 4, won.bossHealth), []);
});

test('the boss walks the whole room, from the left wall to the right wall', () => {
  let left = Infinity, right = 0;

  for (let tick = 0; tick < 6000; tick++) { const b = boss(tick); left = Math.min(left, b.x); right = Math.max(right, b.x + b.w); }

  assert.ok(left < 60, `he reaches ${left} on the left`);
  assert.ok(right > 1220, `he reaches ${right} on the right`);
});

test('every platform in level 5 can be reached by jumping, and lies above the boss so that he walks under it', () => {
  const tops = LEVELS[4].platforms.map(p => p.y);
  const reachable = new Set([620]);

  for (let round = 0; round < tops.length; round++) for (const top of tops) if ([...reachable].some(from => from - top <= 100)) reachable.add(top);

  assert.deepEqual(tops.filter(top => !reachable.has(top)), []);
  for (const platform of LEVELS[4].platforms.slice(1)) assert.ok(platform.y < 620 - LEVELS[4].bosses[0].h, `platform at ${platform.y}`);
});

test('the purple box in level 5 sends out a little man every 5 seconds, who can be jumped on', () => {
  const none = menAt(599, 4, [], -1);
  const one = menAt(600, 4, [], -1);
  const two = menAt(1200, 4, [], -1);
  const gone = menAt(1200, 4, [100], -1);

  assert.equal(none.length, 0);
  assert.equal(one.length, 1);
  assert.equal(two.length, 2);
  assert.equal(one[0].stomp, true);
  assert.deepEqual(gone.map(m => m.index), [101]);
  assert.ok([spawnerRect(4).x + spawnerRect(4).w, spawnerRect(4).x - 24].includes(one[0].x));
});

test('landing on the purple box takes strength off it, and after 30 landings it is gone and no more men come', () => {
  const box = spawnerRect(4);
  let world = onLevel(4, { ...spawn('p'), x: box.x + 40, y: box.y - 44 - 1, vy: 300, grounded: false }, { tick: 50 });

  world = stepWorld(world, { p: neutral });
  assert.equal(world.spawnerHealth, 29);

  const nearly = onLevel(4, { ...spawn('p'), x: box.x + 40, y: box.y - 44 - 1, vy: 300, grounded: false }, { tick: 5000, spawnerHealth: 1 });
  const destroyed = stepWorld(nearly, { p: neutral });
  const later = menAt(9000, 4, [], destroyed.spawnerEnd);
  const before = menAt(9000, 4, [], -1);

  assert.equal(destroyed.spawnerHealth, 0);
  assert.equal(destroyed.spawnerEnd, 5001);
  assert.equal(before.length, 15);
  assert.equal(later.length, 8);
});

test('the purple box is solid, and a player stands on top of it', () => {
  const box = spawnerRect(4);
  let world = onLevel(4, { ...spawn('p'), x: box.x + 40, y: box.y - 44 - 30, vy: 0, grounded: false }, { tick: 50 });

  for (let i = 0; i < 90; i++) world = stepWorld(world, { p: neutral });

  assert.equal(world.players.p.y + world.players.p.h, box.y);
});

test('level 6 has three bosses with ten strength each, and is won when all three are gone', () => {
  const six = LEVELS[5];
  const one = onLevel(5, spawn('p'), { bossHealth: [0, 1, 0] });
  const b = bossesAt(1, 5, [0, 1, 0])[0];
  const landing = onLevel(5, { ...spawn('p'), x: b.x + 10, y: b.y - 44 + 3, vy: 200, grounded: false }, { bossHealth: [0, 1, 0] });

  const won = stepWorld(landing, { p: neutral });

  assert.deepEqual(six.bosses.map(x => x.health), [10, 10, 10]);
  assert.equal(stepWorld(one, { p: neutral }).won, false);
  assert.deepEqual(won.bossHealth, [0, 0, 0]);
  assert.equal(won.won, true);
});

test('level 6 starts its three bosses at different places in their cycle, so they do not slam together', () => {
  const slamming = [0, 1, 2].filter(i => bossesAt(300, 5)[i].state === 'slamming');

  assert.equal(bossesAt(0, 5).length, 3);
  assert.ok(slamming.length < 3);
});

test('levels 5 and 6 can be won with synthetic input by a bot that jumps on the bosses', () => {
  const actions = [{ move: 1, jump: false, run: true }, { move: -1, jump: false, run: true }, { move: 1, jump: true, run: true }, { move: -1, jump: true, run: true }, neutral, { move: 0, jump: true, run: false }];
  const play = level => {
    let world = onLevel(level, spawn('p'));
    while (world.tick < 20000 && !world.won) {
      let best = 0, bestScore = -Infinity;
      for (const [i, action] of actions.entries()) {
        let trial = world;
        for (let k = 0; k < 50; k++) trial = stepWorld(trial, { p: action });
        const p = trial.players.p;
        const alive = bossesAt(trial.tick, level, trial.bossHealth);
        const nearest = alive.reduce((m, b) => Math.min(m, Math.abs(p.x + 15 - (b.x + b.w / 2)) * 0.3 + Math.max(0, p.y - (b.y - 44)) * 0.2), Infinity);
        const score = -trial.bossHealth.reduce((a, h) => a + h, 0) * 1000 + p.hearts * 120 - p.rescues * 500 - (alive.length ? nearest : 0);
        if (score > bestScore) { bestScore = score; best = i; }
      }
      for (let k = 0; k < 10 && !world.won; k++) world = stepWorld(world, { p: actions[best] });
    }
    return world;
  };

  assert.equal(play(4).won, true);
  assert.equal(play(5).won, true);
});

test('the director offers every level the platformer has, in step with its list', () => {
  assert.equal(PLATFORMER_LEVELS.length, LEVELS.length);
});

test('in level 4 too, landing on a little man bounces a player and he goes away', () => {
  const man = walkersAt(101, 3)[0];
  const above = { ...createWorld(3), tick: 100, players: { p: { ...spawn('p'), x: man.x - 3, y: man.y - 44 + 3, vy: 200, grounded: false } }, active: ['p'] };

  const landed = stepWorld(above, { p: neutral });

  assert.ok(landed.players.p.vy < 0);
  assert.equal(landed.players.p.rescues, 0);
  assert.deepEqual(landed.gone, [0]);
});

test('the men from the purple box wander on their own: different speeds and directions, never side by side', () => {
  const men = menAt(6000, 4, [], -1);
  const again = menAt(6000, 4, [], -1);
  const moved = menAt(6050, 4, [], -1);
  const steps = men.map((m, i) => Math.abs(moved[i].x - m.x));

  assert.equal(men.length, 10);
  assert.deepEqual(again, men);
  assert.equal(new Set(men.map(m => Math.round(m.x))).size, men.length);
  assert.ok(new Set(steps.map(step => Math.round(step))).size > 3, `steps ${steps}`);
  assert.ok(men.some(m => m.facing === 'left') && men.some(m => m.facing === 'right'));
  for (const m of men) assert.ok(m.x >= 0 && m.x <= 1280 - m.w);
});

test('the three men in level 3 do not move in step with each other', () => {
  const gaps = new Set();

  for (let tick = 0; tick < 3000; tick += 100) { const [a, b, c] = menAt(tick, 2); gaps.add(Math.round(b.x - a.x)); gaps.add(Math.round(c.x - b.x)); }

  assert.ok(gaps.size > 12, `${gaps.size} different gaps`);
});
