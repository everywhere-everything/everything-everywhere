import { WIDTH, HEIGHT, GROUND, LEVELS, platformsAt, starsAt, ballsAt, walkersAt, bossesAt, spawnerRect, liftRect, HEARTS } from './world.js';
import type { World, Rect, Player, Facing, BallAt, WalkerAt, BossAt } from './world.js';

// Picture-book style chosen by the family: loose ink lines and watercolour washes on paper.
// Children's drawings supply the characters; without them players stay inked outlines.
const PAPER = '#f7f2e7';
const INK = '#26211d';
const WASH = {
  red: 'rgba(190, 62, 50, 0.78)',
  green: 'rgba(96, 142, 88, 0.72)',
  purple: 'rgba(132, 78, 162, 0.78)',
  grey: 'rgba(120, 120, 128, 0.72)',
  ochre: 'rgba(214, 166, 70, 0.8)',
  sky: 'rgba(132, 168, 196, 0.22)',
  wood: 'rgba(170, 112, 60, 0.82)',
  leaf: ['rgba(76, 146, 72, 0.8)', 'rgba(46, 112, 58, 0.5)', 'rgba(140, 184, 88, 0.45)'],
};
const FONT = '"URW Gothic", "Century Gothic", "Avenir Next", sans-serif';

const backgroundArt = new Image();
backgroundArt.onload = () => { sceneries.clear(); };
backgroundArt.src = '/family-art/background.png';
// One character per player slot, each drawn by the children. Fractions are of the image.
type Character = {
  file: string;
  // Where the drawn body sits, so the hitbox lines up with the body rather than raised arms or signs.
  body: { left: number; right: number; bottom: number };
  // The way the child drew it looking; it is mirrored to face the other way.
  facing: Facing;
  // Line drawings get a green wash; painted ones keep their own colours.
  finish: 'green-wash' | 'as-painted';
  // Areas left paper-white under the wash.
  unpainted: Rect[];
};
const CHARACTERS: Character[] = [
  { file: 'player.png', body: { left: 0.32, right: 0.81, bottom: 0.96 }, facing: 'left', finish: 'green-wash',
    unpainted: [{ x: 0.44, y: 0.76, w: 0.275, h: 0.13 }] },
  { file: 'player2.png', body: { left: 0.2, right: 0.8, bottom: 0.97 }, facing: 'right', finish: 'as-painted', unpainted: [] },
];
const characterArt = CHARACTERS.map(character => {
  const image = new Image();
  image.src = `/family-art/${character.file}`;
  return image;
});
const painted = new Map<number, HTMLCanvasElement>();

type Point = [number, number];

// Deterministic jitter, so the hand-drawn wobble stays still between frames.
function noise(seed: number): number {
  const x = Math.sin(seed * 12.9898) * 43758.5453;
  return x - Math.floor(x);
}

function wobble(points: Point[], seed: number, amount: number): Point[] {
  const result: Point[] = [];
  for (const [i, [x, y]] of points.entries()) {
    const next = points[i + 1];
    result.push([x + (noise(seed + i * 7.1) - 0.5) * amount, y + (noise(seed + i * 3.7) - 0.5) * amount]);
    if (!next) break;
    const steps = Math.floor(Math.hypot(next[0] - x, next[1] - y) / 48);
    for (let s = 1; s <= steps; s++) {
      const t = s / (steps + 1);
      const k = seed + i * 31 + s * 5.3;
      result.push([x + (next[0] - x) * t + (noise(k) - 0.5) * amount, y + (next[1] - y) * t + (noise(k + 1.9) - 0.5) * amount]);
    }
  }
  return result;
}

function trace(ctx: CanvasRenderingContext2D, points: Point[]) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const point of points.slice(1)) ctx.lineTo(...point);
}

function ink(ctx: CanvasRenderingContext2D, points: Point[], seed: number, width = 3) {
  ctx.strokeStyle = INK;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = width;
  trace(ctx, wobble(points, seed, 2.5));
  ctx.stroke();
}

// Watercolour sits slightly off the ink line, as it would on paper.
function wash(ctx: CanvasRenderingContext2D, points: Point[], seed: number, colour: string) {
  ctx.fillStyle = colour;
  trace(ctx, wobble(points.map(([x, y]) => [x + 3, y + 2] as Point), seed + 99, 7));
  ctx.closePath();
  ctx.fill();
}

const corners = (r: Rect): Point[] => [[r.x, r.y], [r.x + r.w, r.y], [r.x + r.w, r.y + r.h], [r.x, r.y + r.h], [r.x, r.y]];

function polkaDots(ctx: CanvasRenderingContext2D, area: Rect, seed: number, spacing = 22) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(area.x, area.y, area.w, area.h);
  ctx.clip();
  ctx.fillStyle = PAPER;
  for (let y = area.y + spacing / 2, row = 0; y < area.y + area.h; y += spacing, row++) {
    for (let x = area.x + (row % 2 ? spacing / 2 : spacing / 4); x < area.x + area.w; x += spacing) {
      ctx.beginPath();
      ctx.arc(x + (noise(seed + x) - 0.5) * 3, y + (noise(seed + y) - 0.5) * 3, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

// A thought cloud: inked circles whose inner lines are covered by paper, leaving one outline.
function cloud(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  const puffs: Point[] = [[0, 0], [0.9, -0.35], [1.9, -0.1], [2.6, 0.25], [1.3, 0.35], [-0.7, 0.3]];
  const radii = [1, 1.15, 0.95, 0.7, 0.9, 0.7];
  const circles = puffs.map(([dx, dy], i) => [x + dx * size, y + dy * size, radii[i] * size * 0.62]);
  ctx.fillStyle = INK;
  for (const [cx, cy, r] of circles) { ctx.beginPath(); ctx.arc(cx, cy, r + 1.6, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = PAPER;
  for (const [cx, cy, r] of circles) { ctx.beginPath(); ctx.arc(cx, cy, r - 1.4, 0, Math.PI * 2); ctx.fill(); }
}

// The Christmas look (the "Christmas Village" world): a cooler, darker picture, snow on the ground and platforms, a
// Christmas tree for the flag, presents for the diamonds and snow falling.
let christmas = false;
export function setTheme(world: string | undefined) {
  const next = world === 'christmas-village';
  if (next === christmas) return;
  christmas = next;
  sceneries.clear();
  floatingSprites = paintFloatingSprites();
}
const WHITE = 'rgba(250, 250, 255, 0.95)';
function snowCap(ctx: CanvasRenderingContext2D, rect: Rect, seed: number) {
  const cap: Point[] = [[rect.x - 2, rect.y + 1]];
  for (let x = rect.x; x <= rect.x + rect.w; x += 22) cap.push([x, rect.y - 5 - noise(seed + x) * 4], [x + 11, rect.y + 7 + noise(seed + x + 1) * 5]);
  cap.push([rect.x + rect.w + 2, rect.y + 1]);
  wash(ctx, cap, seed + 7, WHITE);
  ink(ctx, cap, seed + 8, 2);
}

function paper(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  if (backgroundArt.complete && backgroundArt.naturalWidth) {
    ctx.drawImage(backgroundArt, 0, 0, WIDTH, HEIGHT);
    if (christmas) { ctx.fillStyle = 'rgba(40, 70, 120, 0.3)'; ctx.fillRect(0, 0, WIDTH, HEIGHT); }
    return;
  }
  wash(ctx, [[-20, -20], [WIDTH + 20, -20], [WIDTH + 20, 300], [WIDTH * 0.6, 340], [WIDTH * 0.25, 290], [-20, 330]], 3, WASH.sky);
  ctx.fillStyle = 'rgba(120, 100, 70, 0.07)';
  for (let i = 0; i < 1400; i++) ctx.fillRect(noise(i) * WIDTH, noise(i + 0.5) * HEIGHT, 1.5, 1.5);
  if (christmas) { ctx.fillStyle = 'rgba(40, 70, 120, 0.3)'; ctx.fillRect(0, 0, WIDTH, HEIGHT); }
}

function platform(ctx: CanvasRenderingContext2D, rect: Rect, seed: number) {
  const ground = isGround(rect);
  wash(ctx, corners(rect), seed, ground ? WASH.wood : WASH.red);
  if (ground) {
    // Wood grain, so the ground reads as the shelf in the background.
    ctx.save();
    ctx.globalAlpha = 0.35;
    for (let y = rect.y + 16; y < rect.y + rect.h - 6; y += 18) {
      const from = rect.x + 10 + noise(seed + y) * 40;
      ink(ctx, [[from, y], [from + rect.w * 0.45, y + 2], [rect.x + rect.w - 12, y - 1]], seed + y, 1.5);
    }
    ctx.restore();
  } else if (christmas) {
    // Candy-cane stripes.
    for (let x = rect.x + 8; x < rect.x + rect.w - 6; x += 22) wash(ctx, [[x, rect.y + 2], [x + 10, rect.y + 2], [x + 4, rect.y + rect.h - 2], [x - 6, rect.y + rect.h - 2]], seed + x, WHITE);
  } else {
    polkaDots(ctx, rect, seed, 18);
  }
  ink(ctx, corners(rect), seed);
  if (christmas) snowCap(ctx, rect, seed);
}

// The goal at Christmas: a tree of three green layers with a yellow star on top, standing on the ground.
function christmasTree(ctx: CanvasRenderingContext2D, goal: Rect) {
  const x = goal.x + 22;
  const base = goal.y + goal.h;
  ink(ctx, [[x, base], [x, base - 16]], 44, 4);
  for (const [i, [width, bottom, top]] of ([[70, base - 12, base - 62], [56, base - 52, base - 100], [40, base - 90, base - 136]] as const).entries()) {
    const layer: Point[] = [[x - width / 2, bottom], [x + width / 2, bottom], [x, top]];
    wash(ctx, layer, 45 + i, WASH.green);
    ink(ctx, [...layer, layer[0]], 48 + i, 2.5);
  }
  const star: Point[] = Array.from({ length: 11 }, (_, i) => [x + Math.cos(-Math.PI / 2 + (i / 10) * Math.PI * 2) * (i % 2 ? 6 : 13), base - 142 + Math.sin(-Math.PI / 2 + (i / 10) * Math.PI * 2) * (i % 2 ? 6 : 13)]);
  wash(ctx, star, 52, WASH.ochre);
  ink(ctx, star, 53, 2);
}

function flag(ctx: CanvasRenderingContext2D, goal: Rect) {
  if (christmas) { christmasTree(ctx, goal); return; }
  const x = goal.x + 12;
  const top = goal.y - 38;
  const banner: Point[] = [[x, top], [x + 58, top + 14], [x + 4, top + 44]];
  wash(ctx, banner, 41, WASH.red);
  polkaDots(ctx, { x, y: top, w: 58, h: 44 }, 41, 14);
  ink(ctx, [...banner, [x, top]], 43, 2.5);
  ink(ctx, [[x, goal.y + goal.h + 2], [x, top - 10]], 42, 3.5);
}

const sceneries = new Map<number, HTMLCanvasElement>();
const isGround = (rect: Rect) => rect.h > 40;
const SPRITE_MARGIN = 16;

// Floating platforms are painted once each, then moved as whole pictures.
const paintFloatingSprites = () => LEVELS.map(level => new Map(level.platforms.flatMap((rect, i) => {
  if (isGround(rect)) return [];
  const canvas = document.createElement('canvas');
  canvas.width = rect.w + SPRITE_MARGIN * 2;
  canvas.height = rect.h + SPRITE_MARGIN * 2;
  platform(canvas.getContext('2d')!, { ...rect, x: SPRITE_MARGIN, y: SPRITE_MARGIN }, 11 + i * 17);
  return [[i, canvas] as const];
})));
let floatingSprites = paintFloatingSprites();

// Everything that never moves is painted once, which keeps each frame cheap on the Pi.
function drawScenery(level: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext('2d')!;
  paper(ctx);
  if (!backgroundArt.naturalWidth) {
    cloud(ctx, 150, 110, 34);
    cloud(ctx, 640, 70, 26);
    cloud(ctx, 1040, 150, 40);
  }
  for (const [i, rect] of LEVELS[level].platforms.entries()) if (isGround(rect)) platform(ctx, rect, 11 + i * 17);
  flag(ctx, LEVELS[level].goal);
  return canvas;
}

function present(ctx: CanvasRenderingContext2D, x: number, y: number, seed: number) {
  const box: Point[] = [[x - 13, y - 11], [x + 13, y - 11], [x + 13, y + 13], [x - 13, y + 13], [x - 13, y - 11]];
  wash(ctx, box, seed, WASH.red);
  ink(ctx, box, seed, 2.5);
  ink(ctx, [[x, y - 11], [x, y + 13]], seed + 1, 3);
  ink(ctx, [[x - 13, y + 1], [x + 13, y + 1]], seed + 2, 3);
  ink(ctx, [[x, y - 11], [x - 8, y - 19], [x - 2, y - 12]], seed + 3, 2);
  ink(ctx, [[x, y - 11], [x + 8, y - 19], [x + 2, y - 12]], seed + 4, 2);
}

function diamond(ctx: CanvasRenderingContext2D, x: number, y: number, seed: number) {
  if (christmas) { present(ctx, x, y, seed); return; }
  const shape: Point[] = [[x, y - 14], [x + 13, y], [x, y + 14], [x - 13, y], [x, y - 14]];
  wash(ctx, shape, seed, WASH.ochre);
  ink(ctx, shape, seed, 2.5);
}

// A vacuum cleaner: a striped block in the ground, with lines of air above it while it is up or on its way.
function vacuum(ctx: CanvasRenderingContext2D, rise: number, rect: Rect, tick: number, seed: number) {
  const block = { ...rect, h: GROUND - rect.y + 40 };
  wash(ctx, corners(block), seed, WASH.red);
  for (let x = block.x + 12; x < block.x + block.w - 6; x += 16) ink(ctx, [[x, block.y + 8], [x + 9, block.y + Math.min(block.h - 8, 46)]], seed + x, 2);
  ink(ctx, corners(block), seed);
  if (rise <= 0) return;
  for (let i = 0; i < 3; i++) {
    const x = block.x + block.w * (0.25 + i * 0.25);
    const drift = (tick / 3 + i * 11) % 34;
    ink(ctx, [[x, block.y - 8 - drift], [x, block.y - 24 - drift]], seed + i * 5, 2);
  }
}

const roundShape = (x: number, y: number, radius: number): Point[] =>
  Array.from({ length: 17 }, (_, i) => [x + Math.cos((i / 16) * Math.PI * 2) * radius, y + Math.sin((i / 16) * Math.PI * 2) * radius]);

// A Santa hat on a round head: a red cap that flops to the side the figure looks towards, a white brim and a white bobble.
function santaHat(ctx: CanvasRenderingContext2D, centre: number, headTop: number, radius: number, look: number, seed: number) {
  const brimY = headTop + radius * 0.35;
  const cap: Point[] = [[centre - radius * 1.05, brimY], [centre + radius * 1.05, brimY], [centre + look * radius * 0.5, headTop - radius * 1.1], [centre + look * radius * 1.4, headTop - radius * 0.2]];
  const tip = cap[3];
  wash(ctx, [cap[0], cap[1], [centre + look * radius * 0.6, headTop - radius * 0.9], tip, [centre + look * radius * 0.2, headTop - radius * 0.9]], seed, WASH.red);
  ink(ctx, [cap[0], [centre - look * radius * 0.2, headTop - radius * 0.9], tip, [centre + look * radius * 0.6, headTop - radius * 0.9], cap[1]], seed + 1, 2.5);
  const brim: Point[] = [[centre - radius * 1.15, brimY - 3], [centre + radius * 1.15, brimY - 3], [centre + radius * 1.15, brimY + 4], [centre - radius * 1.15, brimY + 4], [centre - radius * 1.15, brimY - 3]];
  wash(ctx, brim, seed + 2, WHITE);
  ink(ctx, brim, seed + 3, 2);
  const bobble = roundShape(tip[0], tip[1], Math.max(3.5, radius * 0.3));
  wash(ctx, bobble, seed + 4, WHITE);
  ink(ctx, bobble, seed + 5, 2);
}

// A little man as the children draw him: a round head, a line for a body, arms and legs that swing as he walks.
function littleMan(ctx: CanvasRenderingContext2D, man: WalkerAt, tick: number, seed: number) {
  const centre = man.x + man.w / 2;
  const head = 11;
  const neck = man.y + head * 2;
  const hip = man.y + man.h - 24;
  const swing = Math.sin(tick / 7) * 9;
  const look = man.facing === 'right' ? 1 : -1;
  const face = roundShape(centre, man.y + head, head);
  wash(ctx, face, seed, WASH.red);
  ink(ctx, face, seed + 1, 2.5);
  ink(ctx, [[centre + look * 2 - 5, man.y + head - 2], [centre + look * 2 - 2, man.y + head - 2]], seed + 2, 2);
  ink(ctx, [[centre + look * 2 + 3, man.y + head - 2], [centre + look * 2 + 6, man.y + head - 2]], seed + 3, 2);
  ink(ctx, [[centre, neck], [centre, hip]], seed + 4, 2.5);
  if (christmas) santaHat(ctx, centre, man.y, head, look, seed + 30);
  ink(ctx, [[centre - 14, neck + 12 + swing / 3], [centre, neck + 5], [centre + 14, neck + 12 - swing / 3]], seed + 5, 2.5);
  ink(ctx, [[centre - 10 - swing, man.y + man.h], [centre, hip], [centre + 10 + swing, man.y + man.h]], seed + 6, 2.5);
}

// The boss: a big version of the little man with a club that rests on his shoulder while he walks, goes up over his
// head before a slam and lies on the ground in front of him during it, with dust where it hurts.
function bossFigure(ctx: CanvasRenderingContext2D, boss: BossAt, tick: number, hurt: boolean) {
  const look = boss.facing === 'right' ? 1 : -1;
  const centre = boss.x + boss.w / 2;
  const head = Math.max(20, Math.round(boss.w * 0.34));
  const neck = boss.y + head * 2;
  const hip = boss.y + boss.h - 38;
  const step = boss.state === 'walking' ? Math.sin(tick / 9) * 12 : 0;
  const face = roundShape(centre, boss.y + head, head);
  wash(ctx, face, 501, hurt ? WASH.red : WASH[boss.look]);
  ink(ctx, face, 502, 3.5);
  ink(ctx, [[centre + look * 4 - 10, boss.y + head - 4], [centre + look * 4 - 3, boss.y + head - 4]], 503, 3);
  ink(ctx, [[centre + look * 4 + 4, boss.y + head - 4], [centre + look * 4 + 11, boss.y + head - 4]], 504, 3);
  ink(ctx, [[centre, neck], [centre, hip]], 505, 3.5);
  if (christmas) santaHat(ctx, centre, boss.y, head, look, 560 + boss.index * 10);
  ink(ctx, [[centre - 14 - step, boss.y + boss.h], [centre, hip], [centre + 14 + step, boss.y + boss.h]], 506, 3.5);
  const hand: [number, number] = boss.state === 'raising' ? [centre + look * 22, neck - 6] : boss.state === 'slamming' ? [centre + look * 34, neck + 28] : [centre + look * 30, neck + 14];
  ink(ctx, [[centre, neck + 8], hand], 507, 3.5);
  const tip: [number, number] = boss.state === 'raising' ? [hand[0], hand[1] - 90] : boss.state === 'slamming' ? [centre + look * 120, boss.y + boss.h - 14] : [hand[0] + look * 30, hand[1] - 56];
  ink(ctx, [hand, tip], 508, 5);
  const dx = tip[0] - hand[0], dy = tip[1] - hand[1];
  const length = Math.hypot(dx, dy) || 1;
  const along: Point = [dx / length, dy / length], across: Point = [-along[1], along[0]];
  const block: Point[] = [[0, -16], [34, -22], [34, 22], [0, 16]].map(([a, b]) => [tip[0] + along[0] * a + across[0] * b, tip[1] + along[1] * a + across[1] * b]);
  wash(ctx, block, 509, WASH.red);
  ink(ctx, [...block, block[0]], 510, 3);
  for (const zone of boss.strike) {
    for (let i = 0; i < 6; i++) {
      const x = zone.x + ((i + 0.5) / 6) * zone.w;
      ink(ctx, [[x, GROUND - 4], [x + (look * 6), GROUND - 14 - ((i + tick) % 3) * 8]], 520 + i, 2.5);
    }
  }
}

// The hearts a player has left, one row for each player in the top left corner.
function heart(ctx: CanvasRenderingContext2D, x: number, y: number, full: boolean) {
  const size = 11;
  const points: Point[] = Array.from({ length: 25 }, (_, i) => {
    const angle = (i / 24) * Math.PI * 2;
    return [x + 16 * Math.sin(angle) ** 3 * (size / 16), y - (13 * Math.cos(angle) - 5 * Math.cos(2 * angle) - 2 * Math.cos(3 * angle) - Math.cos(4 * angle)) * (size / 16)];
  });
  if (full) wash(ctx, points, 530, WASH.red);
  ink(ctx, points, 531, 2.5);
}
// A strength bar in the top right corner, one row below another for each boss and spawner.
function bossBar(ctx: CanvasRenderingContext2D, row: number, health: number, most: number, colour: string) {
  const left = WIDTH - 24 - 240;
  const top = 22 + row * 30;
  ink(ctx, [[left, top], [left + 240, top], [left + 240, top + 22], [left, top + 22], [left, top]], 540 + row, 3);
  for (let i = 0; i < most; i++) {
    if (i >= health) continue;
    const from = left + 4 + (i * 232) / most;
    wash(ctx, [[from, top + 4], [from + 232 / most - 3, top + 4], [from + 232 / most - 3, top + 18], [from, top + 18]], 541 + i, colour);
  }
}

// The purple box that sends out little men: hatched like the drawing, with its hatching moving a little when it is hit.
function spawnerBox(ctx: CanvasRenderingContext2D, box: Rect, hurt: boolean, seed: number) {
  const outline: Point[] = [[box.x, box.y], [box.x + box.w, box.y], [box.x + box.w, box.y + box.h], [box.x, box.y + box.h], [box.x, box.y]];
  wash(ctx, outline, seed, hurt ? WASH.red : WASH.purple);
  ink(ctx, outline, seed + 1, 3.5);
  for (let i = 1; i < 9; i++) ink(ctx, [[box.x + (i * box.w) / 9, box.y + 8], [box.x + (i * box.w) / 9 - 8, box.y + box.h - 8]], seed + 2 + i, 2);
}

// A ball on its line from the ceiling, with short rays round it as in the child's drawing.
function swingingBall(ctx: CanvasRenderingContext2D, ball: BallAt) {
  const seed = 61 + ball.pivot;
  ink(ctx, [[ball.pivot, 0], [ball.x, ball.y]], seed, 2.5);
  const circle = roundShape(ball.x, ball.y, ball.radius);
  wash(ctx, circle, seed + 10, WASH.red);
  ink(ctx, circle, seed + 20, 3);
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2 + 0.2;
    ink(ctx, [[ball.x + Math.cos(angle) * ball.radius * 1.15, ball.y + Math.sin(angle) * ball.radius * 1.15], [ball.x + Math.cos(angle) * ball.radius * 1.5, ball.y + Math.sin(angle) * ball.radius * 1.5]], seed + 30 + i, 2);
  }
}

const loaded = (image: HTMLImageElement) => image.complete && image.naturalWidth > 0;

// The child's lines over a green wash that bleeds slightly past them, painted once.
function paint(character: Character, art: HTMLImageElement): HTMLCanvasElement {
  const { naturalWidth: w, naturalHeight: h } = art;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  if (character.finish === 'as-painted') {
    ctx.drawImage(art, 0, 0);
    return canvas;
  }
  const bleed = w * 0.012;
  ctx.drawImage(art, bleed, bleed * 0.7);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = WASH.leaf[0];
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < 14; i++) {
    ctx.fillStyle = WASH.leaf[i % WASH.leaf.length];
    ctx.beginPath();
    ctx.ellipse(noise(i + 0.3) * w, noise(i + 0.7) * h, w * (0.12 + noise(i) * 0.2), h * (0.1 + noise(i + 0.1) * 0.18), noise(i + 0.9) * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalCompositeOperation = 'destination-out';
  for (const area of character.unpainted) ctx.fillRect(area.x * w, area.y * h, area.w * w, area.h * h);
  ctx.globalCompositeOperation = 'multiply';
  ctx.drawImage(art, 0, 0);
  return canvas;
}

// Slots without their own drawing borrow the first character that has one.
function characterFor(slot: number): number | undefined {
  const own = slot % CHARACTERS.length;
  if (loaded(characterArt[own])) return own;
  const fallback = characterArt.findIndex(loaded);
  return fallback >= 0 ? fallback : undefined;
}

// Returns the top of the drawing, so labels clear tall characters; undefined when there is no art.
function drawPlayer(ctx: CanvasRenderingContext2D, player: Player, slot: number, tick: number): number | undefined {
  const index = characterFor(slot);
  if (index === undefined) return undefined;
  const character = CHARACTERS[index];
  const art = characterArt[index];
  if (!painted.has(index)) painted.set(index, paint(character, art));
  const { body } = character;
  const scale = player.w / ((body.right - body.left) * art.naturalWidth);
  const width = art.naturalWidth * scale;
  const height = art.naturalHeight * scale;
  // A gentle idle breath, quicker and bouncier while walking; physics never sees it.
  const walking = player.grounded && Math.abs(player.vx) > 20;
  const phase = slot * 1.7;
  const bob = walking ? -Math.abs(Math.sin(tick / 9 + phase)) * 4 : Math.sin(tick / 50 + phase) * 1.5;
  const centre = (body.left + body.right) / 2;
  ctx.save();
  const top = player.y + player.h - body.bottom * height + bob;
  ctx.translate(player.x + player.w / 2, top);
  if (player.facing !== character.facing) ctx.scale(-1, 1);
  ctx.drawImage(painted.get(index)!, -centre * width, 0, width, height);
  ctx.restore();
  return top;
}

// `names` holds the director's player names by slot; an empty name shows the player number.
export function render(ctx: CanvasRenderingContext2D, world: World, names: readonly string[] = []): void {
  if (!sceneries.has(world.level)) sceneries.set(world.level, drawScenery(world.level));
  ctx.drawImage(sceneries.get(world.level)!, 0, 0);
  for (const [i, rect] of platformsAt(world.tick, world.level, world.lifts).entries()) {
    const sprite = floatingSprites[world.level].get(i);
    if (sprite) ctx.drawImage(sprite, Math.round(rect.x) - SPRITE_MARGIN, rect.y - SPRITE_MARGIN);
  }
  for (const [i, pad] of LEVELS[world.level].lifts.entries()) vacuum(ctx, world.lifts[i], liftRect(pad, world.lifts[i]), world.tick, 301 + i * 13);
  for (const ball of ballsAt(world.tick, world.level)) swingingBall(ctx, ball);
  for (const man of walkersAt(world.tick, world.level, world.gone, world.spawnerEnd)) littleMan(ctx, man, world.tick, 401 + man.index * 17);
  const box = world.spawnerHealth > 0 ? spawnerRect(world.level) : undefined;
  if (box) spawnerBox(ctx, box, world.tick - world.spawnerHit < 40, 601);
  for (const boss of bossesAt(world.tick, world.level, world.bossHealth)) bossFigure(ctx, boss, world.tick, world.tick - world.bossHit[boss.index] < 40);
  for (const [i, item] of starsAt(world.tick, world.level).entries()) {
    if (!world.collected.includes(i)) diamond(ctx, item.x, item.y + Math.sin(world.tick / 40 + i) * 3, 200 + i * 13);
  }
  ctx.font = `bold 22px ${FONT}`;
  ctx.textAlign = 'center';
  for (const [slot, id] of world.active.entries()) {
    const player = world.players[id];
    if (!player) continue;
    if (player.grounded) {
      ctx.fillStyle = 'rgba(38, 33, 29, 0.14)';
      ctx.beginPath();
      ctx.ellipse(player.x + player.w / 2, player.y + player.h + 1, player.w * 0.8, 4, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = INK;
    const label = names[slot] || String(slot + 1);
    // A player who was just hit blinks.
    ctx.globalAlpha = player.hurt > 0 && Math.floor(player.hurt / 8) % 2 === 0 ? 0.35 : 1;
    const top = drawPlayer(ctx, player, slot, world.tick);
    if (top !== undefined) ctx.fillText(label, player.x + player.w / 2, Math.min(player.y, top) - 8);
    else {
      ink(ctx, corners(player), 300 + slot * 7, 2.5);
      ctx.fillText(label, player.x + player.w / 2, player.y + 30);
    }
  }
  ctx.globalAlpha = 1;
  if (christmas) {
    // Snow falls from the top, each flake at its own speed and drift; the same for a given tick.
    ctx.fillStyle = WHITE;
    for (let i = 0; i < 70; i++) {
      const speed = 0.6 + noise(i + 0.3) * 1.2;
      const x = (noise(i) * WIDTH + Math.sin(world.tick / 60 + i) * 14 + WIDTH) % WIDTH;
      const y = (noise(i + 0.7) * HEIGHT + world.tick * speed) % HEIGHT;
      ctx.beginPath();
      ctx.arc(x, y, 1.6 + noise(i + 0.1) * 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.textAlign = 'left';
  const { bosses = [], spawner } = LEVELS[world.level];
  if (bosses.length > 0 || spawner) {
    for (const [slot, id] of world.active.entries()) for (let i = 0; i < HEARTS; i++) heart(ctx, 36 + i * 32, 34 + slot * 30, i < (world.players[id]?.hearts ?? HEARTS));
    for (const [i, boss] of bosses.entries()) bossBar(ctx, i, world.bossHealth[i], boss.health, WASH[boss.look]);
    if (spawner) bossBar(ctx, bosses.length, world.spawnerHealth, spawner.health, WASH.purple);
  }
}
