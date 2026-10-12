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
    for (const wall of PLATFORMS) {
      if (!overlaps(p, wall)) continue;
      if (p.vx > 0) p.x = wall.x - p.w;
      if (p.vx < 0) p.x = wall.x + wall.w;
      p.vx = 0;
    }
    p.vy = Math.min(950, p.vy + 1750 * DT);
    p.y += p.vy * DT;
    p.grounded = false;
    for (const floor of PLATFORMS) {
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
    for (const [i, star] of STARS.entries()) {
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
