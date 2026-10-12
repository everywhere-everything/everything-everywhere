// A night garden in the picture-book style: wobbly ink lines, soft washes, glowing fireflies.
import { WIDTH, HEIGHT, JAR, GOAL, CATCH_RADIUS } from './world.ts';
import type { World, Firefly } from './world.ts';
import type { FireflyColour, FireflyDirection } from '../../../shared/protocol.ts';

export const FIREFLY_COLOURS_CSS: Record<FireflyColour, string> = {
  gold: '#ffcd46', blue: '#6eb4ff', pink: '#ff82c8', green: '#96eb6e',
};
// Each player's net and light bar colour, by player number.
export const PLAYER_COLOURS = ['#7bb661', '#e8902a', '#5b8fd6', '#d66fa8'];
const INK = '#1d1a24';
const PAPER = '#f7f2e7';
const FONT = '"URW Gothic", "Century Gothic", "Avenir Next", sans-serif';

// Deterministic noise, so lines wobble the same way every frame and nothing shimmers.
function noise(seed: number): number {
  const x = Math.sin(seed * 12.9898) * 43758.5453;
  return x - Math.floor(x);
}

function inkPath(ctx: CanvasRenderingContext2D, points: [number, number][], seed: number, width = 2.5, close = false) {
  ctx.beginPath();
  points.forEach(([x, y], i) => {
    const wx = x + (noise(seed + i * 3.1) - 0.5) * 2.2;
    const wy = y + (noise(seed + i * 7.7) - 0.5) * 2.2;
    if (i === 0) ctx.moveTo(wx, wy); else ctx.lineTo(wx, wy);
  });
  if (close) ctx.closePath();
  ctx.lineWidth = width;
  ctx.strokeStyle = INK;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.stroke();
}

function circlePoints(cx: number, cy: number, r: number, steps = 28): [number, number][] {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const a = (i / steps) * Math.PI * 2;
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
  });
}

function wash(ctx: CanvasRenderingContext2D, colour: string, alpha: number, draw: () => void) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = colour;
  draw();
  ctx.restore();
}

// The sky, moon, tree and bushes never change; they are painted once.
let scenery: HTMLCanvasElement | undefined;
function drawScenery(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH; canvas.height = HEIGHT;
  const ctx = canvas.getContext('2d')!;
  const sky = ctx.createLinearGradient(0, 0, 0, HEIGHT);
  sky.addColorStop(0, '#1b2140'); sky.addColorStop(0.7, '#2c3560'); sky.addColorStop(1, '#3a3f5c');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  // Paper grain showing through the night wash.
  for (let i = 0; i < 2600; i++) {
    ctx.fillStyle = `rgba(247, 242, 231, ${noise(i) * 0.05})`;
    ctx.fillRect(noise(i + 0.3) * WIDTH, noise(i + 0.7) * HEIGHT, 2, 2);
  }
  for (let i = 0; i < 70; i++) {
    ctx.fillStyle = `rgba(255, 250, 220, ${0.3 + noise(i + 9) * 0.5})`;
    ctx.beginPath();
    ctx.arc(noise(i + 1.1) * WIDTH, noise(i + 2.2) * 330, 1 + noise(i + 3.3) * 1.4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Moon.
  wash(ctx, '#f4e9c0', 0.9, () => { ctx.beginPath(); ctx.arc(1080, 120, 52, 0, Math.PI * 2); ctx.fill(); });
  wash(ctx, '#f4e9c0', 0.12, () => { ctx.beginPath(); ctx.arc(1080, 120, 90, 0, Math.PI * 2); ctx.fill(); });
  inkPath(ctx, circlePoints(1080, 120, 52), 41, 2);
  // Tree trunk and branch on the left, where the owl sits.
  wash(ctx, '#4a3a33', 0.95, () => { ctx.fillRect(40, 0, 70, HEIGHT - 120); });
  inkPath(ctx, [[40, 0], [44, 200], [38, 400], [42, HEIGHT - 120]], 51, 3);
  inkPath(ctx, [[110, 0], [106, 220], [112, 420], [108, HEIGHT - 120]], 52, 3);
  wash(ctx, '#4a3a33', 0.95, () => { ctx.beginPath(); ctx.moveTo(100, 190); ctx.lineTo(300, 170); ctx.lineTo(300, 186); ctx.lineTo(100, 214); ctx.fill(); });
  inkPath(ctx, [[105, 190], [200, 179], [300, 170]], 53, 2.5);
  inkPath(ctx, [[105, 214], [200, 199], [300, 186]], 54, 2.5);
  // Leaves on the tree.
  for (let i = 0; i < 14; i++) {
    const x = 20 + noise(i + 60) * 330, y = noise(i + 61) * 150;
    wash(ctx, '#3d6b45', 0.75, () => { ctx.beginPath(); ctx.ellipse(x, y, 46, 30, noise(i) * 3, 0, Math.PI * 2); ctx.fill(); });
  }
  // Bushes along the bottom: fireflies rise from here and hide here in the rain.
  for (let i = 0; i < 12; i++) {
    const x = i * 118 - 20 + noise(i + 80) * 40, r = 70 + noise(i + 81) * 40;
    wash(ctx, i % 2 ? '#2f5a3b' : '#3d6b45', 0.92, () => { ctx.beginPath(); ctx.arc(x, HEIGHT - 40, r, Math.PI, 0); ctx.fill(); });
    inkPath(ctx, circlePoints(x, HEIGHT - 40, r, 20).slice(10), 90 + i, 2.2);
  }
  wash(ctx, '#2a4a33', 1, () => ctx.fillRect(0, HEIGHT - 40, WIDTH, 40));
  return canvas;
}

function glow(ctx: CanvasRenderingContext2D, x: number, y: number, colour: string, radius: number, strength: number) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
  g.addColorStop(0, `rgba(255, 255, 235, ${strength})`);
  g.addColorStop(0.18, colour);
  g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = g;
  ctx.globalAlpha = strength;
  ctx.beginPath(); ctx.arc(x, y, radius, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1;
}

function drawFirefly(ctx: CanvasRenderingContext2D, firefly: Firefly, tick: number, rain: boolean) {
  const pulse = 0.65 + 0.35 * Math.sin(tick / 14 + firefly.id * 1.7);
  const colour = FIREFLY_COLOURS_CSS[firefly.colour];
  // Big and bright enough to read from the sofa; dimmer under the rain.
  const size = (rain ? 30 : 40) * (0.85 + pulse * 0.3);
  glow(ctx, firefly.x, firefly.y, colour, size * 1.8, (rain ? 0.35 : 0.5) * pulse);
  glow(ctx, firefly.x, firefly.y, colour, size, rain ? 0.75 : 1);
  // A tiny inked body and wings.
  ctx.fillStyle = INK;
  ctx.beginPath(); ctx.ellipse(firefly.x, firefly.y, 3.2, 2.2, firefly.heading, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(247, 242, 231, 0.55)';
  ctx.lineWidth = 1;
  const flap = Math.sin(tick / 2 + firefly.id) * 2;
  ctx.beginPath(); ctx.ellipse(firefly.x - 2, firefly.y - 4 - flap, 3, 4.5, -0.4, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(firefly.x + 2, firefly.y - 4 - flap, 3, 4.5, 0.4, 0, Math.PI * 2); ctx.stroke();
}

function drawOwl(ctx: CanvasRenderingContext2D, awake: boolean, tick: number) {
  const x = 230, y = 132;
  wash(ctx, '#8a6a48', 1, () => { ctx.beginPath(); ctx.ellipse(x, y, 34, 42, 0, 0, Math.PI * 2); ctx.fill(); });
  inkPath(ctx, circlePoints(x, y, 38, 24).map(([px, py]) => [px, y + (py - y) * 1.1]), 120, 2.2);
  inkPath(ctx, [[x - 30, y - 30], [x - 22, y - 50], [x - 12, y - 34]], 121, 2.2);
  inkPath(ctx, [[x + 30, y - 30], [x + 22, y - 50], [x + 12, y - 34]], 122, 2.2);
  for (const side of [-1, 1]) {
    const ex = x + side * 14, ey = y - 10;
    if (awake) {
      wash(ctx, '#fad65a', 1, () => { ctx.beginPath(); ctx.arc(ex, ey, 11, 0, Math.PI * 2); ctx.fill(); });
      ctx.fillStyle = INK;
      ctx.beginPath(); ctx.arc(ex + Math.sin(tick / 60) * 3, ey, 5, 0, Math.PI * 2); ctx.fill();
      inkPath(ctx, circlePoints(ex, ey, 11, 14), 130 + side, 1.6);
    } else {
      inkPath(ctx, [[ex - 9, ey], [ex, ey + 4], [ex + 9, ey]], 140 + side, 2);
    }
  }
  wash(ctx, '#fad65a', 1, () => { ctx.beginPath(); ctx.moveTo(x - 5, y + 2); ctx.lineTo(x + 5, y + 2); ctx.lineTo(x, y + 12); ctx.fill(); });
  if (awake) {
    ctx.font = `bold 26px ${FONT}`;
    ctx.fillStyle = PAPER;
    ctx.textAlign = 'center';
    ctx.fillText('Shh…', x + 90, y - 40);
  }
}

function drawJar(ctx: CanvasRenderingContext2D, world: World) {
  const { x, y, w, h } = JAR;
  const left = x - w / 2, top = y - h / 2;
  const fill = world.jar.length / GOAL;
  // The jar lights the garden as it fills.
  glow(ctx, x, y, 'rgba(255, 220, 120, 0.5)', 120 + fill * 260, 0.25 + fill * 0.55);
  wash(ctx, '#cfe3ee', 0.18, () => ctx.fillRect(left, top, w, h));
  world.jar.forEach((colour, i) => {
    const fx = left + 18 + noise(i + 200) * (w - 36);
    const fy = top + h - 16 - noise(i + 201) * (h * 0.75) + Math.sin(world.tick / 30 + i) * 4;
    glow(ctx, fx, fy, FIREFLY_COLOURS_CSS[colour], 18, 0.9);
  });
  inkPath(ctx, [[left, top + 6], [left - 4, top + h * 0.5], [left, top + h], [left + w, top + h], [left + w + 4, top + h * 0.5], [left + w, top + 6]], 210, 3);
  wash(ctx, '#8a6a48', 1, () => ctx.fillRect(left - 6, top - 14, w + 12, 18));
  inkPath(ctx, [[left - 6, top - 14], [left + w + 6, top - 14], [left + w + 6, top + 4], [left - 6, top + 4]], 211, 2.5, true);
}

function drawNet(ctx: CanvasRenderingContext2D, x: number, y: number, colour: string, label: string, radius: number, seed: number) {
  // Handle down towards the player, hoop and mesh.
  inkPath(ctx, [[x + radius * 0.7, y + radius * 0.7], [x + radius * 2.1, y + radius * 2.4]], seed, 4);
  wash(ctx, colour, 0.18, () => { ctx.beginPath(); ctx.arc(x, y, radius, 0, Math.PI * 2); ctx.fill(); });
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, radius, 0, Math.PI * 2); ctx.clip();
  ctx.strokeStyle = 'rgba(247, 242, 231, 0.35)';
  ctx.lineWidth = 1;
  for (let d = -radius; d <= radius; d += 10) {
    ctx.beginPath(); ctx.moveTo(x + d, y - radius); ctx.lineTo(x + d, y + radius); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - radius, y + d); ctx.lineTo(x + radius, y + d); ctx.stroke();
  }
  ctx.restore();
  ctx.save();
  ctx.lineWidth = 5;
  ctx.strokeStyle = colour;
  ctx.beginPath(); ctx.arc(x, y, radius, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
  inkPath(ctx, circlePoints(x, y, radius + 3, 24), seed + 1, 2);
  ctx.font = `bold 22px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = PAPER;
  ctx.fillText(label, x, y - radius - 12);
}

function drawRain(ctx: CanvasRenderingContext2D, tick: number) {
  ctx.strokeStyle = 'rgba(180, 205, 235, 0.45)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 140; i++) {
    const x = (noise(i + 300) * WIDTH + tick * 2) % WIDTH;
    const y = (noise(i + 301) * HEIGHT + tick * 9) % HEIGHT;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 4, y + 16); ctx.stroke();
  }
  ctx.fillStyle = 'rgba(20, 25, 45, 0.25)';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
}

export function render(ctx: CanvasRenderingContext2D, world: World, direction: FireflyDirection, names: readonly string[]): void {
  scenery ??= drawScenery();
  ctx.drawImage(scenery, 0, 0);
  drawOwl(ctx, direction.owl, world.tick);
  drawJar(ctx, world);
  for (const firefly of world.fireflies) drawFirefly(ctx, firefly, world.tick, direction.rain);
  if (direction.rain) drawRain(ctx, world.tick);
  const radius = direction.rain ? CATCH_RADIUS.rain : CATCH_RADIUS.clear;
  for (const [slot, id] of world.active.entries()) {
    const net = world.nets[id];
    if (net) drawNet(ctx, net.x, net.y, PLAYER_COLOURS[slot], names[slot] || String(slot + 1), radius, 400 + slot * 10);
  }
  // The director's colour challenge, as a glowing firefly in the corner.
  if (direction.only) {
    glow(ctx, WIDTH - 70, HEIGHT - 80, FIREFLY_COLOURS_CSS[direction.only], 40, 1);
    ctx.font = `bold 20px ${FONT}`;
    ctx.fillStyle = PAPER;
    ctx.textAlign = 'center';
    ctx.fillText('only', WIDTH - 70, HEIGHT - 130);
  }
  ctx.textAlign = 'left';
}
