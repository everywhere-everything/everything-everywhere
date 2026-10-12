export const WIDTH = 1280;
export const HEIGHT = 720;
export const DT = 1 / 120;
export type Rect = { x: number; y: number; w: number; h: number };
export type Controls = { move: number; jump: boolean; run: boolean };
export type Facing = 'left' | 'right';
export type Player = Rect & {
  id: string; vx: number; vy: number; grounded: boolean; facing: Facing;
  jumpHeld: boolean; coyote: number; buffer: number; rescues: number;
};
export type World = {
  tick: number; paused: boolean; won: boolean; players: Record<string, Player>;
  active: string[]; collected: number[];
};
export const PLATFORMS: readonly Rect[] = [
  { x: 0, y: 620, w: 380, h: 100 }, { x: 460, y: 620, w: 400, h: 100 },
  { x: 940, y: 620, w: 340, h: 100 }, { x: 240, y: 520, w: 160, h: 24 },
  { x: 460, y: 450, w: 160, h: 24 }, { x: 700, y: 380, w: 170, h: 24 },
  { x: 950, y: 470, w: 150, h: 24 },
];
export const STARS = [{ x: 315, y: 482 }, { x: 540, y: 412 }, { x: 785, y: 342 }, { x: 1025, y: 432 }];
// Floating platforms sway sideways; ground stays put. Each diamond rides the platform beneath it.
// Offsets start at zero on tick 0, so the level begins where it is drawn above.
type Sway = { platform: number; travel: number; period: number; direction: 1 | -1 };
const SWAYS: readonly Sway[] = [
  { platform: 3, travel: 45, period: 600, direction: 1 }, { platform: 4, travel: 40, period: 720, direction: -1 },
  { platform: 5, travel: 50, period: 660, direction: 1 }, { platform: 6, travel: 45, period: 780, direction: -1 },
];
const STAR_PLATFORMS = [3, 4, 5, 6];
function sway(platform: number, tick: number): number {
  const s = SWAYS.find(item => item.platform === platform);
  return s ? Math.round(s.direction * s.travel * Math.sin((2 * Math.PI * tick) / s.period) * 100) / 100 : 0;
}
export function platformsAt(tick: number): Rect[] {
  return PLATFORMS.map((rect, i) => ({ ...rect, x: rect.x + sway(i, tick) }));
}
export function starsAt(tick: number): { x: number; y: number }[] {
  return STARS.map((star, i) => ({ ...star, x: star.x + sway(STAR_PLATFORMS[i], tick) }));
}
export const GOAL: Rect = { x: 1190, y: 500, w: 45, h: 120 };
export const overlaps = (a: Rect, b: Rect) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
export function spawn(id: string, slot = 0): Player {
  return { id, x: 65 + slot * 46, y: 576, w: 30, h: 44, vx: 0, vy: 0, facing: 'right',
    grounded: true, jumpHeld: false, coyote: 8, buffer: 0, rescues: 0 };
}
export function createWorld(): World { return { tick: 0, paused: false, won: false, players: {}, active: [], collected: [] }; }
export function pauseWorld(world: World, paused: boolean): World { return { ...world, paused }; }
export function restartWorld(world: World): World {
  return { ...createWorld(), active: [...world.active], players: Object.fromEntries(world.active.map((id, i) => [id, spawn(id, i)])) };
}

// One fixed tick. The renderer, wall clock, devices and AI never mutate this state.
export function stepWorld(world: World, inputs: Record<string, Controls>): World {
  if (world.paused || world.won) return world;
  const next: World = { ...world, tick: world.tick + 1, players: { ...world.players },
    active: Object.keys(inputs).sort().slice(0, 4), collected: [...world.collected] };
  for (const [slot, id] of next.active.entries()) {
    const old = world.players[id] ?? spawn(id, slot);
    const p = { ...old };
    // A player standing on a swaying platform travels with it.
    if (p.grounded) {
      const below = platformsAt(world.tick).findIndex(r => p.y + p.h === r.y && p.x + p.w > r.x && p.x < r.x + r.w);
      if (below >= 0) p.x += sway(below, next.tick) - sway(below, world.tick);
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
    const platforms = platformsAt(next.tick);
    for (const wall of platforms) {
      if (!overlaps(p, wall)) continue;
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
    if (p.y > HEIGHT + 80) {
      const rescued = spawn(id, slot);
      rescued.rescues = old.rescues + 1;
      rescued.jumpHeld = jump;
      rescued.facing = p.facing;
      next.players[id] = rescued;
      continue;
    }
    for (const [i, star] of starsAt(next.tick).entries()) {
      if (!next.collected.includes(i) && overlaps(p, { x: star.x - 15, y: star.y - 15, w: 30, h: 30 })) next.collected.push(i);
    }
    next.players[id] = p;
  }
  // Every currently active player reaches the flag; stars are a shared bonus.
  next.won = next.active.length > 0 && next.active.every(id => {
    const p = next.players[id];
    return p.grounded && overlaps(p, GOAL);
  });
  return next;
}
