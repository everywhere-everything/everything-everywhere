// The cockpit in the picture-book style: a window onto a daytime sky with hoops to fly through,
// and a dashboard showing the engine. The pilot reads the dashboard and tells the repairer what to do.
import { WIDTH, HEIGHT, RING_RADIUS, DIAL_TOLERANCE, GOAL } from './world.ts';
import type { World, Ring } from './world.ts';
import { MAX_MALFUNCTION, PART_COLOURS } from '../../../shared/protocol.ts';
import type { PartColour } from '../../../shared/protocol.ts';
import { INK, PAPER, FONT, noise, inkPath, circlePoints, wash } from '../../../shared/ink.ts';

export const PART_COLOURS_CSS: Record<PartColour, string> = {
  red: '#d2493b', yellow: '#f2c53d', green: '#5fa055', blue: '#4f86c6',
};
const BRICK = '#be3e32';
const VIEW = { height: 500, centreX: WIDTH / 2, centreY: 250, unitX: 520, unitY: 210 };
const DASH = { top: VIEW.height };

// What the game page adds on top of the world: names and passing moments.
export type Overlay = { pilotName: string; hornUntil: number; now: number };

// The sky, sun and window frame never change; they are painted once.
let sky: HTMLCanvasElement | undefined;
function drawSky(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH; canvas.height = VIEW.height;
  const ctx = canvas.getContext('2d')!;
  const gradient = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  gradient.addColorStop(0, '#8fb8d8'); gradient.addColorStop(0.6, '#c9dde6'); gradient.addColorStop(1, PAPER);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, WIDTH, VIEW.height);
  for (let i = 0; i < 2200; i++) {
    ctx.fillStyle = `rgba(29, 26, 36, ${noise(i) * 0.04})`;
    ctx.fillRect(noise(i + 0.3) * WIDTH, noise(i + 0.7) * VIEW.height, 2, 2);
  }
  wash(ctx, '#f6d36b', 0.95, () => { ctx.beginPath(); ctx.arc(1080, 90, 46, 0, Math.PI * 2); ctx.fill(); });
  inkPath(ctx, circlePoints(1080, 90, 46), 3, 2);
  return canvas;
}

function cloud(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, seed: number) {
  wash(ctx, '#ffffff', 0.85, () => {
    ctx.beginPath();
    for (let i = 0; i < 4; i++) ctx.arc(x + (i - 1.5) * size * 0.5, y - noise(seed + i) * size * 0.3, size * (0.35 + noise(seed + i + 9) * 0.2), 0, Math.PI * 2);
    ctx.fill();
  });
  inkPath(ctx, [[x - size, y + 4], [x + size, y + 4]], seed, 1.6);
}

function project(ring: Ring, world: World) {
  const scale = 1 / (1 + ring.z * 5);
  return {
    x: VIEW.centreX + (ring.x - world.craft.x) * VIEW.unitX * scale,
    y: VIEW.centreY + (ring.y - world.craft.y) * VIEW.unitY * scale,
    rx: RING_RADIUS * VIEW.unitX * scale, ry: RING_RADIUS * VIEW.unitY * scale * 1.6, scale,
  };
}

function drawRing(ctx: CanvasRenderingContext2D, ring: Ring, world: World) {
  const p = project(ring, world);
  ctx.save();
  ctx.globalAlpha = Math.min(1, (1 - ring.z) * 3);
  ctx.lineWidth = Math.max(3, 26 * p.scale);
  ctx.strokeStyle = BRICK;
  ctx.beginPath(); ctx.ellipse(p.x, p.y, p.rx, p.ry, 0, 0, Math.PI * 2); ctx.stroke();
  // White polka dots, as on the platformer's bricks.
  ctx.fillStyle = PAPER;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + ring.id;
    ctx.beginPath(); ctx.arc(p.x + Math.cos(a) * p.rx, p.y + Math.sin(a) * p.ry, Math.max(1, 5 * p.scale), 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawView(ctx: CanvasRenderingContext2D, world: World) {
  // A malfunction rocks the whole view; the craft also leans into its turns.
  const m = world.malfunction;
  const roll = world.craft.vx * 0.12 + Math.sin(world.tick / 9) * 0.035 * m;
  const shakeX = (noise(world.tick) - 0.5) * 10 * m;
  const shakeY = (noise(world.tick + 0.5) - 0.5) * 8 * m;
  ctx.save();
  ctx.beginPath(); ctx.rect(0, 0, WIDTH, VIEW.height); ctx.clip();
  ctx.translate(VIEW.centreX + shakeX, VIEW.centreY + shakeY);
  ctx.rotate(roll);
  ctx.translate(-VIEW.centreX, -VIEW.centreY);
  sky ??= drawSky();
  ctx.drawImage(sky, -80, -60, WIDTH + 160, VIEW.height + 120);
  // Hills on the horizon move against the craft, so climbing and turning read as movement.
  const horizon = 330 - world.craft.y * 70;
  for (let layer = 0; layer < 2; layer++) {
    const shift = -world.craft.x * (40 + layer * 60);
    wash(ctx, layer ? '#7aa36a' : '#9cbf8a', 1, () => {
      ctx.beginPath(); ctx.moveTo(-200, VIEW.height + 100);
      for (let x = -200; x <= WIDTH + 200; x += 40) ctx.lineTo(x + shift, horizon + layer * 40 - noise(Math.floor(x / 40) + layer * 50) * 50);
      ctx.lineTo(WIDTH + 200, VIEW.height + 100); ctx.fill();
    });
  }
  for (let i = 0; i < 6; i++) {
    const x = ((noise(i + 20) * WIDTH - world.craft.x * 160 - world.tick * (0.3 + noise(i) * 0.4)) % (WIDTH + 300) + WIDTH + 300) % (WIDTH + 300) - 150;
    cloud(ctx, x, 60 + noise(i + 30) * 170 - world.craft.y * 40, 50 + noise(i + 40) * 40, i * 11);
  }
  for (const ring of [...world.rings].sort((a, b) => b.z - a.z)) drawRing(ctx, ring, world);
  ctx.restore();
  // The nose and its spinning propeller stay put in the middle of the window.
  const cx = VIEW.centreX, base = VIEW.height;
  const nose: [number, number][] = Array.from({ length: 13 }, (_, i) => {
    const a = Math.PI - (i / 12) * Math.PI;
    return [cx + Math.cos(a) * 120, base - Math.sin(a) * 88];
  });
  wash(ctx, BRICK, 1, () => { ctx.beginPath(); nose.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.fill(); });
  inkPath(ctx, nose, 70, 3);
  const blade = world.paused ? 0.6 : world.tick * 0.9;
  ctx.save(); ctx.translate(cx, base - 88); ctx.rotate(blade);
  wash(ctx, INK, 0.25, () => { ctx.beginPath(); ctx.ellipse(0, 0, 90, 12, 0, 0, Math.PI * 2); ctx.fill(); });
  ctx.restore();
  wash(ctx, PAPER, 1, () => { ctx.beginPath(); ctx.arc(cx, base - 88, 10, 0, Math.PI * 2); ctx.fill(); });
  inkPath(ctx, circlePoints(cx, base - 88, 10, 12), 71, 2);
  // A small cross shows where the craft will pass.
  inkPath(ctx, [[cx - 16, VIEW.centreY], [cx + 16, VIEW.centreY]], 72, 2);
  inkPath(ctx, [[cx, VIEW.centreY - 16], [cx, VIEW.centreY + 16]], 73, 2);
  // Window frame.
  ctx.lineWidth = 14; ctx.strokeStyle = INK;
  ctx.strokeRect(7, 7, WIDTH - 14, VIEW.height - 7);
}

function drawPart(ctx: CanvasRenderingContext2D, colour: PartColour, x: number, y: number, world: World) {
  const fault = world.fault?.colour === colour ? world.fault : null;
  const flash = fault && Math.floor(world.tick / 30) % 2 === 0;
  // A cog: a wash with teeth, outlined in ink.
  const teeth = 8, r = 40;
  const points: [number, number][] = [];
  for (let i = 0; i <= teeth * 2; i++) {
    const a = (i / (teeth * 2)) * Math.PI * 2;
    const rr = i % 2 ? r : r + 9;
    points.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr]);
  }
  wash(ctx, PART_COLOURS_CSS[colour], fault ? (flash ? 1 : 0.45) : 0.9, () => {
    ctx.beginPath(); points.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py))); ctx.fill();
  });
  inkPath(ctx, points, 200 + x, 2.4, true);
  wash(ctx, PAPER, 1, () => { ctx.beginPath(); ctx.arc(x, y, 12, 0, Math.PI * 2); ctx.fill(); });
  inkPath(ctx, circlePoints(x, y, 12, 12), 210 + x, 2);
  if (!fault) return;
  // What is wrong, drawn big on the part: a bolt to turn (with turns left), a crack, or a pressure arrow.
  ctx.font = `bold 46px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round'; ctx.lineWidth = 8; ctx.strokeStyle = PAPER; ctx.fillStyle = INK;
  const glyph = (text: string, gx: number, gy: number) => { ctx.strokeText(text, gx, gy); ctx.fillText(text, gx, gy); };
  if (fault.kind === 'loose') {
    glyph('↻', x, y);
    ctx.font = `bold 22px ${FONT}`;
    glyph('●'.repeat(fault.turnsLeft), x, y + 68);
  } else if (fault.kind === 'worn') {
    ctx.lineWidth = 10; ctx.strokeStyle = PAPER;
    ctx.beginPath(); ctx.moveTo(x - 30, y - 34); ctx.lineTo(x - 8, y - 10); ctx.lineTo(x - 18, y + 4); ctx.lineTo(x + 6, y + 30); ctx.stroke();
    inkPath(ctx, [[x - 30, y - 34], [x - 8, y - 10], [x - 18, y + 4], [x + 6, y + 30]], 220 + x, 5);
  } else {
    glyph('⇅', x, y);
  }
}

function drawGauge(ctx: CanvasRenderingContext2D, world: World, x: number, y: number) {
  const r = 70;
  const angle = (value: number) => Math.PI + value * Math.PI;
  wash(ctx, PAPER, 1, () => { ctx.beginPath(); ctx.arc(x, y, r, Math.PI, 0); ctx.fill(); });
  // The green zone only appears while the pressure is wrong; that is what the pilot talks the repairer to.
  if (world.fault?.kind === 'pressure') {
    const t = world.fault.target;
    ctx.lineWidth = 16; ctx.strokeStyle = '#5fa055';
    ctx.beginPath(); ctx.arc(x, y, r - 10, angle(t - DIAL_TOLERANCE * 1.5), angle(t + DIAL_TOLERANCE * 1.5)); ctx.stroke();
  }
  inkPath(ctx, circlePoints(x, y, r, 32).slice(16), 300, 2.5);
  inkPath(ctx, [[x - r, y], [x + r, y]], 301, 2.5);
  const a = angle(world.dial);
  inkPath(ctx, [[x, y], [x + Math.cos(a) * (r - 8), y + Math.sin(a) * (r - 8)]], 302, 4);
  wash(ctx, INK, 1, () => { ctx.beginPath(); ctx.arc(x, y, 6, 0, Math.PI * 2); ctx.fill(); });
}

function drawDashboard(ctx: CanvasRenderingContext2D, world: World, overlay: Overlay) {
  const top = DASH.top;
  wash(ctx, '#a0764e', 1, () => ctx.fillRect(0, top, WIDTH, HEIGHT - top));
  for (let i = 0; i < 9; i++) inkPath(ctx, [[0, top + 12 + i * 24], [WIDTH, top + 14 + i * 24]], 400 + i, 0.8);
  inkPath(ctx, [[0, top], [WIDTH, top]], 410, 4);
  // The engine: four coloured parts.
  PART_COLOURS.forEach((colour, i) => drawPart(ctx, colour, 90 + i * 115, top + 105, world));
  drawGauge(ctx, world, 700, top + 150);
  // Warning lights: one per level of malfunction.
  for (let i = 0; i < MAX_MALFUNCTION; i++) {
    const lit = i < world.malfunction && Math.floor(world.tick / 20) % 2 === 0;
    const x = 860 + i * 60, y = top + 70;
    wash(ctx, lit ? '#ff4a3a' : '#5a3a34', 1, () => { ctx.beginPath(); ctx.arc(x, y, 20, 0, Math.PI * 2); ctx.fill(); });
    inkPath(ctx, circlePoints(x, y, 20, 16), 420 + i, 2);
  }
  ctx.fillStyle = PAPER; ctx.font = `bold 34px ${FONT}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(`◯ ${world.collected} / ${GOAL}`, 840, top + 150);
  ctx.font = `bold 24px ${FONT}`;
  ctx.fillText(`✈ ${overlay.pilotName}`, 840, top + 192);
  if (overlay.now < overlay.hornUntil) {
    ctx.save(); ctx.translate(1000, 120); ctx.rotate(-0.08);
    wash(ctx, PAPER, 0.95, () => { ctx.beginPath(); ctx.ellipse(0, 0, 150, 60, 0, 0, Math.PI * 2); ctx.fill(); });
    inkPath(ctx, circlePoints(0, 0, 1, 24).map(([px, py]) => [px * 150, py * 60]), 430, 3);
    ctx.fillStyle = INK; ctx.font = `bold 52px ${FONT}`; ctx.textAlign = 'center';
    ctx.fillText('TOOT!', 0, 4);
    ctx.restore();
  }
}

export function render(ctx: CanvasRenderingContext2D, world: World, overlay: Overlay): void {
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  drawView(ctx, world);
  drawDashboard(ctx, world, overlay);
}
