export const WIDTH = 1280;
export const HEIGHT = 720;
export const DT = 1 / 120;
export type Rect = { x: number; y: number; w: number; h: number };
export type Controls = { move: number; jump: boolean; run: boolean };
export type Facing = 'left' | 'right';
export type Player = Rect & {
  id: string; vx: number; vy: number; grounded: boolean; facing: Facing;
  jumpHeld: boolean; coyote: number; buffer: number; rescues: number;
  // Hearts left (a boss level takes one for each hit) and the ticks left in which a player cannot be hit again.
  hearts: number; hurt: number;
};
// `lifts` holds how far each vacuum cleaner of the level has risen out of the ground, and `gone` which little men
// have been jumped on and have left the level.
export type World = {
  tick: number; paused: boolean; won: boolean; players: Record<string, Player>;
  active: string[]; collected: number[]; level: number; lifts: number[]; gone: number[];
  // Each boss's strength left and the tick he last lost some (empty in a level without bosses).
  bossHealth: number[]; bossHit: number[];
  // A spawner's strength left, the tick it last lost some, and the tick it was destroyed (-1 while it stands).
  spawnerHealth: number; spawnerHit: number; spawnerEnd: number;
};

// Floating platforms sway sideways; ground stays put. Each diamond rides the platform beneath it.
// Offsets start at zero on tick 0, so the level begins where it is drawn.
type Sway = { platform: number; travel: number; period: number; direction: 1 | -1 };
// A vacuum cleaner sits in the ground and carries whoever stands on it up, by at most `rise`.
export type Lift = { x: number; w: number; rise: number };
// A ball on a long line from the ceiling, swinging like a pendulum; touching it sends a player back to the start.
export type Ball = { pivot: number; length: number; swing: number; period: number; radius: number };
// A little man who paces along the ground between `x` and `x + travel`; touching him sends a player back to the start.
// `phase` starts him part-way along his walk; `stomp` lets a player who lands on his head bounce off instead of being sent back.
export type Walker = { x: number; travel: number; period: number; w: number; h: number; phase?: number; stomp?: boolean };
// A boss of a level: he paces around `x`, raises his club, slams it on the ground and rests, over and over.
// `phase` starts him part-way round that cycle, and `look` is the colour he is drawn in.
// A player who lands on his head takes one off his `health`; his body and his slam take a heart from a player.
export type Boss = { health: number; x: number; travel: number; w: number; h: number; phase?: number; look: 'green' | 'purple' | 'grey' };
// A box on the ground that sends out a little man every `every` ticks, until a player has landed on it `health` times
// and it is gone. The men are the kind who can be jumped on (see Walker).
export type Spawner = { x: number; w: number; h: number; health: number; every: number };
export type Level = {
  platforms: readonly Rect[]; stars: readonly { x: number; y: number }[]; starPlatforms: readonly number[];
  swayed: readonly Sway[]; lifts: readonly Lift[]; balls: readonly Ball[]; walkers: readonly Walker[]; goal: Rect; bosses?: readonly Boss[]; spawner?: Spawner;
};

export const GROUND = 620;
export const HEARTS = 3;
// After a hit a player cannot be hit again for this many ticks, and the boss loses strength at most this often.
const HURT_TICKS = 150;
const BOSS_HIT_PAUSE = 40;
const RESPAWN_SAFE_TICKS = 90;
// How fast a vacuum cleaner rises under a player and sinks when it is empty, in pixels a second.
const LIFT_UP = 140;
const LIFT_DOWN = 90;
// A ball hurts a little less far out than it is drawn, so a near miss counts as a miss.
const BALL_FORGIVENESS = 4;

const FIRST: Level = {
  platforms: [
    { x: 0, y: 620, w: 380, h: 100 }, { x: 460, y: 620, w: 400, h: 100 },
    { x: 940, y: 620, w: 340, h: 100 }, { x: 240, y: 520, w: 160, h: 24 },
    { x: 460, y: 450, w: 160, h: 24 }, { x: 700, y: 380, w: 170, h: 24 },
    { x: 950, y: 470, w: 150, h: 24 },
  ],
  stars: [{ x: 315, y: 482 }, { x: 540, y: 412 }, { x: 785, y: 342 }, { x: 1025, y: 432 }],
  starPlatforms: [3, 4, 5, 6],
  swayed: [
    { platform: 3, travel: 45, period: 600, direction: 1 }, { platform: 4, travel: 40, period: 720, direction: -1 },
    { platform: 5, travel: 50, period: 660, direction: 1 }, { platform: 6, travel: 45, period: 780, direction: -1 },
  ],
  lifts: [], balls: [], walkers: [],
  goal: { x: 1190, y: 500, w: 45, h: 120 },
};

// Level 2 comes from a child's drawing: vacuum cleaners in the ground and balls swinging from the ceiling.
// The first vacuum cleaner carries a player up to the ledges; the second reaches the flag's ledge.
const SECOND: Level = {
  platforms: [
    { x: 0, y: 620, w: 1280, h: 100 }, { x: 420, y: 420, w: 200, h: 24 },
    { x: 700, y: 340, w: 170, h: 24 }, { x: 1060, y: 300, w: 220, h: 24 },
  ],
  stars: [{ x: 520, y: 382 }, { x: 785, y: 302 }, { x: 1120, y: 262 }, { x: 660, y: 582 }],
  starPlatforms: [1, 2, 3, 0],
  swayed: [],
  lifts: [{ x: 300, w: 120, rise: 200 }, { x: 900, w: 120, rise: 260 }],
  balls: [
    { pivot: 570, length: 300, swing: 0.85, period: 540, radius: 34 },
    { pivot: 800, length: 330, swing: 0.8, period: 660, radius: 34 },
  ],
  walkers: [],
  goal: { x: 1190, y: 180, w: 45, h: 120 },
};

// From a third drawing (the word START, a big spiky ball hanging from a line, a small platform and an arrow up on the
// right): the ball swings low over the middle of the ground, so a player passes it while it is away, and the small
// platform on the right is safe to stand on.
const THIRD: Level = {
  platforms: [{ x: 0, y: 620, w: 1280, h: 100 }, { x: 1000, y: 520, w: 140, h: 24 }],
  stars: [{ x: 300, y: 582 }, { x: 1070, y: 482 }, { x: 1080, y: 582 }],
  starPlatforms: [0, 1, 0],
  swayed: [],
  lifts: [],
  balls: [{ pivot: 640, length: 560, swing: 0.55, period: 600, radius: 34 }],
  // Three little men walk the whole room, spread out from the start; landing on one bounces a player.
  walkers: [
    { x: 150, travel: 900, period: 1500, w: 24, h: 56, phase: 0, stomp: true },
    { x: 100, travel: 760, period: 1130, w: 24, h: 56, phase: 400, stomp: true },
    { x: 220, travel: 880, period: 1790, w: 24, h: 56, phase: 1100, stomp: true },
  ],
  goal: { x: 1190, y: 500, w: 45, h: 120 },
};

// From a second child's drawing: a spiky ball over a long ledge, two little men on the ground, vacuum cleaners,
// and (the user asked) a few holes in the ground. This is level 4. The left vacuum cleaner reaches the ledge, the right one is the way back up to it, the men pace
// on the ground, and the two holes (170 to 260 and 760 to 850) are a jump wide.
const FOURTH: Level = {
  platforms: [
    { x: 0, y: 620, w: 170, h: 100 }, { x: 260, y: 620, w: 500, h: 100 }, { x: 850, y: 620, w: 430, h: 100 },
    { x: 560, y: 400, w: 510, h: 24 },
  ],
  stars: [{ x: 390, y: 340 }, { x: 760, y: 362 }, { x: 960, y: 362 }, { x: 500, y: 582 }],
  starPlatforms: [1, 3, 3, 1],
  swayed: [],
  lifts: [{ x: 330, w: 120, rise: 220 }, { x: 1090, w: 90, rise: 160 }],
  balls: [{ pivot: 780, length: 330, swing: 0.75, period: 600, radius: 34 }],
  walkers: [
    { x: 560, travel: 80, period: 480, w: 24, h: 56, stomp: true },
    { x: 940, travel: 120, period: 540, w: 24, h: 56, stomp: true },
  ],
  goal: { x: 1190, y: 500, w: 45, h: 120 },
};

// From a fourth drawing: a boss with a club who hits the ground, hearts for each player in one corner and the boss's
// strength in the other, and the three hatched blocks as platforms. Landing on the boss's head wins the level.
const FIFTH: Level = {
  platforms: [{ x: 0, y: 620, w: 1280, h: 100 }, { x: 110, y: 530, w: 160, h: 24 }, { x: 480, y: 450, w: 180, h: 24 }, { x: 1100, y: 530, w: 150, h: 24 }],
  stars: [{ x: 190, y: 492 }, { x: 570, y: 412 }, { x: 1175, y: 492 }],
  starPlatforms: [1, 2, 3],
  swayed: [], lifts: [], balls: [], walkers: [],
  goal: { x: 5000, y: 500, w: 45, h: 120 },
  bosses: [{ health: 8, x: 605, travel: 565, w: 70, h: 80, look: 'green' }],
  // The purple box in the middle, from the user: a little man comes out every 5 seconds until it has been landed on 30 times.
  spawner: { x: 590, w: 100, h: 80, health: 30, every: 600 },
};

// From a fifth drawing: three bosses, each with ten strength, who are a little bit bosses (a purple one, a big one with
// a club and a grey one). A flat arena: a platform would be inside a boss's reach. The level is won when all three
// have lost their strength.
const SIXTH: Level = {
  platforms: [{ x: 0, y: 620, w: 1280, h: 100 }],
  stars: [{ x: 300, y: 582 }, { x: 640, y: 582 }, { x: 980, y: 582 }],
  starPlatforms: [0, 0, 0],
  swayed: [], lifts: [], balls: [], walkers: [],
  goal: { x: 5000, y: 500, w: 45, h: 120 },
  bosses: [
    { health: 10, x: 245, travel: 205, w: 56, h: 80, look: 'purple' },
    { health: 10, x: 620, travel: 240, w: 110, h: 100, phase: 140, look: 'grey' },
    { health: 10, x: 1000, travel: 220, w: 56, h: 85, phase: 280, look: 'green' },
  ],
};

export const LEVELS: readonly Level[] = [FIRST, SECOND, THIRD, FOURTH, FIFTH, SIXTH];
export const PLATFORMS: readonly Rect[] = FIRST.platforms;
export const STARS = FIRST.stars;
export const GOAL: Rect = FIRST.goal;

const round2 = (value: number) => Math.round(value * 100) / 100;
function sway(level: number, platform: number, tick: number): number {
  const s = LEVELS[level].swayed.find(item => item.platform === platform);
  return s ? round2(s.direction * s.travel * Math.sin((2 * Math.PI * tick) / s.period)) : 0;
}
// The vacuum cleaner is a block from the ground up to its top, so it is solid on every side.
export function liftRect(lift: Lift, rise: number): Rect {
  const y = GROUND - rise;
  return { x: lift.x, y, w: lift.w, h: HEIGHT - y };
}
// The level's platforms, then its vacuum cleaners at their present heights.
export function platformsAt(tick: number, level = 0, lifts: readonly number[] = []): Rect[] {
  const { platforms, lifts: pads } = LEVELS[level];
  return [...platforms.map((rect, i) => ({ ...rect, x: rect.x + sway(level, i, tick) })), ...pads.map((pad, i) => liftRect(pad, lifts[i] ?? 0))];
}
export function starsAt(tick: number, level = 0): { x: number; y: number }[] {
  const { stars, starPlatforms } = LEVELS[level];
  return stars.map((star, i) => ({ ...star, x: star.x + sway(level, starPlatforms[i], tick) }));
}
export type BallAt = { x: number; y: number; pivot: number; radius: number };
export function ballsAt(tick: number, level = 0): BallAt[] {
  return LEVELS[level].balls.map(ball => {
    const angle = ball.swing * Math.sin((2 * Math.PI * tick) / ball.period);
    return { x: round2(ball.pivot + ball.length * Math.sin(angle)), y: round2(ball.length * Math.cos(angle)), pivot: ball.pivot, radius: ball.radius };
  });
}
export type WalkerAt = Rect & { facing: Facing; stomp: boolean; index: number };
// The men a spawner has sent out. Each wanders on his own: he steps away from the box, then walks left, walks right or
// stands still for a while, at a speed of his own, and stops at the walls. The choices come from the man's number, so
// the same tick always gives the same picture, but no two men move alike. Their numbers start at SPAWNED_FROM so that
// they do not clash with the level's own men.
export const SPAWNED_FROM = 100;
const SPAWNED_SIZE = { w: 24, h: 56 };
// A repeatable pseudo-random number from 0 up to 1 for two whole numbers.
const chance = (a: number, b: number) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
function wander(i: number, from: number, away: 1 | -1, elapsed: number): { x: number; facing: Facing } {
  const room = WIDTH - SPAWNED_SIZE.w;
  const speed = 0.35 + chance(i, 777) * 0.8;
  let x = from;
  let facing: Facing = away === 1 ? 'right' : 'left';
  let left = elapsed;
  for (let leg = 0; left > 0; leg++) {
    const pick = chance(i, leg * 3 + 1);
    const dir = leg === 0 ? away : pick < 0.4 ? -1 : pick < 0.8 ? 1 : 0;
    const length = leg === 0 ? 100 : 90 + chance(i, leg * 3 + 2) * 300;
    const used = Math.min(left, length);
    if (dir !== 0) facing = dir === 1 ? 'right' : 'left';
    x = Math.max(0, Math.min(room, x + dir * speed * used));
    left -= used;
  }
  return { x, facing };
}
function spawnedAt(tick: number, level: number, gone: readonly number[], end: number): WalkerAt[] {
  const box = LEVELS[level].spawner;
  const men: WalkerAt[] = [];
  if (!box) return men;
  for (let i = 0; (i + 1) * box.every <= tick && (end < 0 || (i + 1) * box.every < end); i++) {
    if (gone.includes(SPAWNED_FROM + i)) continue;
    const away = chance(i, 5) < 0.5 ? 1 : -1;
    const { x, facing } = wander(i, away === 1 ? box.x + box.w : box.x - SPAWNED_SIZE.w, away, tick - (i + 1) * box.every);
    men.push({ x: round2(x), y: GROUND - SPAWNED_SIZE.h, ...SPAWNED_SIZE, stomp: true, facing, index: SPAWNED_FROM + i });
  }
  return men;
}
export const spawnerRect = (level: number): Rect | undefined => {
  const box = LEVELS[level].spawner;
  return box ? { x: box.x, y: GROUND - box.h, w: box.w, h: box.h } : undefined;
};
export function walkersAt(tick: number, level = 0, gone: readonly number[] = [], spawnerEnd = -1): WalkerAt[] {
  const men: WalkerAt[] = spawnedAt(tick, level, gone, spawnerEnd);
  for (const [index, walker] of LEVELS[level].walkers.entries()) {
    if (gone.includes(index)) continue;
    const phase = (2 * Math.PI * (tick + (walker.phase ?? 0))) / walker.period;
    men.push({ x: round2(walker.x + (walker.travel * (1 - Math.cos(phase))) / 2), y: GROUND - walker.h, w: walker.w, h: walker.h,
      stomp: walker.stomp === true, facing: Math.sin(phase) >= 0 ? 'right' : 'left', index });
  }
  return men;
}
// A man hurts a little less far out than he is drawn, as a ball does.
const touchesWalker = (p: Rect, walker: Rect) => overlaps(p, { x: walker.x + 4, y: walker.y + 4, w: walker.w - 8, h: walker.h - 4 });
const touchesBall = (p: Rect, ball: BallAt) => {
  const dx = ball.x - Math.max(p.x, Math.min(ball.x, p.x + p.w));
  const dy = ball.y - Math.max(p.y, Math.min(ball.y, p.y + p.h));
  return dx * dx + dy * dy < (ball.radius - BALL_FORGIVENESS) ** 2;
};
// The boss's walk (all the way across the room and back, slowly), raised club, slam and rest, in ticks. He stands still except while walking, and
// the slam hurts everything near the ground within `SLAM_REACH` of him, on both sides.
const BOSS_WALK = 240, BOSS_RAISE = 60, BOSS_SLAM = 18, BOSS_REST = 102;
const BOSS_CYCLE = BOSS_WALK + BOSS_RAISE + BOSS_SLAM + BOSS_REST;
const SLAM_REACH = 200;
export type BossState = 'walking' | 'raising' | 'slamming' | 'resting';
export type BossAt = Rect & { state: BossState; facing: Facing; strike: Rect[]; index: number; look: Boss['look'] };
export function bossesAt(tick: number, level = 0, health: readonly number[] = []): BossAt[] {
  const men: BossAt[] = [];
  for (const [index, boss] of (LEVELS[level].bosses ?? []).entries()) {
    if (health.length > 0 && health[index] <= 0) continue;
    const time = tick + (boss.phase ?? 0);
    const inCycle = time % BOSS_CYCLE;
    const walked = Math.floor(time / BOSS_CYCLE) * BOSS_WALK + Math.min(inCycle, BOSS_WALK);
    const angle = (2 * Math.PI * walked) / (BOSS_WALK * 8);
    const x = round2(boss.x + boss.travel * Math.sin(angle));
    const state: BossState = inCycle < BOSS_WALK ? 'walking' : inCycle < BOSS_WALK + BOSS_RAISE ? 'raising' : inCycle < BOSS_WALK + BOSS_RAISE + BOSS_SLAM ? 'slamming' : 'resting';
    const strike = state === 'slamming' ? [{ x: x - SLAM_REACH, y: GROUND - 60, w: SLAM_REACH, h: 60 }, { x: x + boss.w, y: GROUND - 60, w: SLAM_REACH, h: 60 }] : [];
    men.push({ x, y: GROUND - boss.h, w: boss.w, h: boss.h, state, facing: Math.cos(angle) >= 0 ? 'right' : 'left', strike, index, look: boss.look });
  }
  return men;
}
export const overlaps = (a: Rect, b: Rect) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
const standsOn = (p: Rect, top: number, x: number, w: number) => Math.abs(p.y + p.h - top) < 0.01 && p.x + p.w > x && p.x < x + w;
export function spawn(id: string, slot = 0): Player {
  return { id, x: 65 + slot * 46, y: 576, w: 30, h: 44, vx: 0, vy: 0, facing: 'right',
    grounded: true, jumpHeld: false, coyote: 8, buffer: 0, rescues: 0, hearts: HEARTS, hurt: 0 };
}
export function createWorld(level = 0): World {
  return { tick: 0, paused: false, won: false, players: {}, active: [], collected: [], level, lifts: LEVELS[level].lifts.map(() => 0), gone: [],
    spawnerHealth: LEVELS[level].spawner?.health ?? 0, spawnerHit: -BOSS_HIT_PAUSE, spawnerEnd: -1,
    bossHealth: (LEVELS[level].bosses ?? []).map(boss => boss.health), bossHit: (LEVELS[level].bosses ?? []).map(() => -BOSS_HIT_PAUSE) };
}
export function pauseWorld(world: World, paused: boolean): World { return { ...world, paused }; }
export function restartWorld(world: World): World {
  return { ...createWorld(world.level), active: [...world.active], players: Object.fromEntries(world.active.map((id, i) => [id, spawn(id, i)])) };
}
// The level after this one, or the first again after the last.
export const nextLevel = (world: World): World => ({ ...world, level: (world.level + 1) % LEVELS.length });

// One fixed tick. The renderer, wall clock, devices and AI never mutate this state.
export function stepWorld(world: World, inputs: Record<string, Controls>): World {
  if (world.paused || world.won) return world;
  const level = LEVELS[world.level];
  const next: World = { ...world, tick: world.tick + 1, players: { ...world.players },
    active: Object.keys(inputs).sort().slice(0, 4), collected: [...world.collected], lifts: [],
    bossHealth: [...world.bossHealth], bossHit: [...world.bossHit] };
  // A vacuum cleaner rises while someone stands on it and sinks back when it is empty.
  next.lifts = level.lifts.map((pad, i) => {
    const top = GROUND - world.lifts[i];
    const occupied = next.active.some(id => { const p = world.players[id]; return p?.grounded && standsOn(p, top, pad.x, pad.w); });
    return round2(occupied ? Math.min(pad.rise, world.lifts[i] + LIFT_UP * DT) : Math.max(0, world.lifts[i] - LIFT_DOWN * DT));
  });
  const balls = ballsAt(next.tick, world.level);
  const walkers = walkersAt(next.tick, world.level, world.gone, world.spawnerEnd);
  const box = world.spawnerHealth > 0 ? spawnerRect(world.level) : undefined;
  const bosses = bossesAt(next.tick, world.level, world.bossHealth);
  for (const [slot, id] of next.active.entries()) {
    const old = world.players[id] ?? spawn(id, slot);
    const p = { ...old, hurt: Math.max(0, (old.hurt ?? 0) - 1), hearts: old.hearts ?? HEARTS };
    // A player standing on a swaying platform travels with it, and on a vacuum cleaner rises and sinks with it.
    if (p.grounded) {
      const below = platformsAt(world.tick, world.level, world.lifts).findIndex(r => standsOn(p, r.y, r.x, r.w));
      if (below >= 0 && below < level.platforms.length) p.x += sway(world.level, below, next.tick) - sway(world.level, below, world.tick);
      const pad = level.lifts.findIndex((lift, i) => standsOn(p, GROUND - world.lifts[i], lift.x, lift.w));
      if (pad >= 0) p.y -= next.lifts[pad] - world.lifts[pad];
    }
    const input = inputs[id];
    const move = Number.isFinite(input.move) ? Math.max(-1, Math.min(1, input.move)) : 0;
    const jump = input.jump === true;
    // A small dead zone keeps stick drift from turning an idle player around.
    if (Math.abs(move) > 0.2) p.facing = move > 0 ? 'right' : 'left';
    p.coyote = p.grounded ? 8 : Math.max(0, p.coyote - 1);
    p.buffer = jump && !p.jumpHeld ? 8 : Math.max(0, p.buffer - 1);
    if (p.buffer > 0 && p.coyote > 0) {
      p.vy = -630; p.grounded = false; p.coyote = 0; p.buffer = 0;
    }
    if (!jump && p.jumpHeld && p.vy < -260) p.vy = -260;
    p.jumpHeld = jump;
    const speed = input.run === true ? 330 : 230;
    const target = move * speed;
    const acceleration = p.grounded ? 2300 : 1400;
    p.vx += Math.max(-acceleration * DT, Math.min(acceleration * DT, target - p.vx));
    p.x = Math.max(0, Math.min(WIDTH - p.w, p.x + p.vx * DT));
    const platforms = [...platformsAt(next.tick, world.level, next.lifts), ...(box ? [box] : [])];
    for (const wall of platforms) {
      // Feet on a block's top are not inside its side, even when a rising block leaves them a rounding error apart.
      if (!overlaps(p, wall) || p.y + p.h <= wall.y + 0.01) continue;
      // A platform swaying into a standing player pushes them, rather than lifting them on top.
      const fromLeft = p.vx === 0 ? p.x + p.w / 2 < wall.x + wall.w / 2 : p.vx > 0;
      p.x = fromLeft ? wall.x - p.w : wall.x + wall.w;
      p.vx = 0;
    }
    p.vy = Math.min(950, p.vy + 1750 * DT);
    p.y += p.vy * DT;
    p.grounded = false;
    for (const floor of platforms) {
      if (!overlaps(p, floor)) continue;
      if (p.vy > 0) { p.y = floor.y - p.h; p.grounded = true; }
      else if (p.vy < 0) p.y = floor.y + floor.h;
      p.vy = 0;
    }
    // Landing on the head of a man who allows it is a bounce; any other touch of a man sends the player back.
    const stomped = walkers.filter(walker => walker.stomp && p.vy >= 0 && old.y + old.h <= walker.y + 8 && touchesWalker(p, walker));
    if (stomped.length > 0) {
      p.vy = -450; p.grounded = false;
      next.gone = [...next.gone, ...stomped.map(walker => walker.index).filter(index => !next.gone.includes(index))];
    }
    // Landing on the box takes strength off it, and when that is gone it disappears and sends out no more men.
    if (box && p.grounded && !old.grounded && standsOn(p, box.y, box.x, box.w) && next.tick - world.spawnerHit >= BOSS_HIT_PAUSE) {
      next.spawnerHealth = Math.max(0, next.spawnerHealth - 1); next.spawnerHit = next.tick;
      if (next.spawnerHealth === 0) next.spawnerEnd = next.tick;
    }
    // The bosses: landing on a head takes strength off that boss and bounces the player; any body or slam that is not
    // landed on takes a heart, and a player who is out of hearts is sent back to the start.
    const landedOn = bosses.filter(boss => p.vy >= 0 && old.y + old.h <= boss.y + 10 && overlaps(p, { x: boss.x + 4, y: boss.y, w: boss.w - 8, h: boss.h }));
    for (const boss of landedOn) {
      p.vy = -520; p.grounded = false;
      if (next.tick - world.bossHit[boss.index] >= BOSS_HIT_PAUSE) { next.bossHealth[boss.index] = Math.max(0, next.bossHealth[boss.index] - 1); next.bossHit[boss.index] = next.tick; }
    }
    const hitBy = p.hurt === 0 ? bosses.find(boss => !landedOn.includes(boss) && (overlaps(p, { x: boss.x + 8, y: boss.y + 8, w: boss.w - 16, h: boss.h - 8 }) || boss.strike.some(zone => overlaps(p, zone)))) : undefined;
    if (hitBy) {
      p.hearts -= 1; p.hurt = HURT_TICKS;
      p.vx = p.x + p.w / 2 < hitBy.x + hitBy.w / 2 ? -260 : 260; p.vy = -300; p.grounded = false;
    }
    if (p.y > HEIGHT + 80 || p.hearts <= 0 || balls.some(ball => touchesBall(p, ball)) || walkers.some(walker => !stomped.includes(walker) && touchesWalker(p, walker))) {
      const rescued = spawn(id, slot);
      rescued.rescues = old.rescues + 1;
      // A level with bosses gives a player who comes back a moment of safety, in case a slam lands on the start.
      if (level.bosses) rescued.hurt = RESPAWN_SAFE_TICKS;
      rescued.jumpHeld = jump;
      rescued.facing = p.facing;
      next.players[id] = rescued;
      continue;
    }
    for (const [i, star] of starsAt(next.tick, world.level).entries()) {
      if (!next.collected.includes(i) && overlaps(p, { x: star.x - 15, y: star.y - 15, w: 30, h: 30 })) next.collected.push(i);
    }
    next.players[id] = p;
  }
  // Every currently active player reaches the flag; stars are a shared bonus.
  next.won = next.active.length > 0 && (level.bosses ? next.bossHealth.every(health => health <= 0) : next.active.every(id => {
    const p = next.players[id];
    return p.grounded && overlaps(p, level.goal);
  }));
  return next;
}
