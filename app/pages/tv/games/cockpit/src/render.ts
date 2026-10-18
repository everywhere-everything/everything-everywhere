// The spacecraft cockpit in the picture-book style: a window onto space with glowing rings to fly through, and
// below it a dashboard of instruments: the engine's four parts, the pressure gauge, the board computer (which
// reports what is wrong, and shows the engineer's camera during a camera job), the fuse, the caution lights and
// the readouts. The pilot reads the dashboard and tells the engineer what to do.
import { WIDTH, HEIGHT, RING_RADIUS, ASTEROID_RADIUS, DIAL_TOLERANCE, fuseSeconds, fuseLeft, secondsLeft, unrest } from './world.ts';
import type { World, Ring, Asteroid } from './world.ts';
import { MAX_MALFUNCTION, PART_COLOURS } from '#shared/protocol.ts';
import { colourName, objectName, t } from '#shared/i18n.ts';
import type { PartColour } from '#shared/protocol.ts';
import { INK, PAPER, FONT, noise, inkPath, circlePoints, wash } from '#shared/ink.ts';

export const PART_COLOURS_CSS: Record<PartColour, string> = {
  red: '#d2493b', yellow: '#f2c53d', green: '#5fa055', blue: '#4f86c6',
};
const BRICK = '#be3e32';
const GOLD = '#f2c53d';
const GREEN = '#3f8a32';
const VIEW = { height: 440, centreX: WIDTH / 2, centreY: 220, unitX: 520, unitY: 185 };
const DASH = { top: VIEW.height };

// What the game page adds on top of the world: names and passing moments.
// `level` is the ladder's level, null while a game plan sets up the flight; `camera` is the engineer's live picture.
export type Overlay = {
  pilotName: string; hornUntil: number; now: number; best: number; sky: string; mission: { job: string; step: string | null }; notice: string | null;
  level: number | null; camera: { video: HTMLVideoElement; label: string } | null;
};

// A hex colour moved towards white by `amount` (0..1), for the far end of the sky.
export function lighten(hex: string, amount: number): string {
  const value = /^#([0-9a-f]{6})$/i.exec(hex)?.[1] ?? '141a33';
  const channels = [0, 2, 4].map(i => Math.round(parseInt(value.slice(i, i + 2), 16) * (1 - amount) + 255 * amount));
  return `#${channels.map(channel => channel.toString(16).padStart(2, '0')).join('')}`;
}

// The sky, the stars and a distant ringed planet only change with the world; they are painted once per sky.
let space: HTMLCanvasElement | undefined;
let spaceSky = '';
function drawSpace(sky: string): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH; canvas.height = VIEW.height;
  const ctx = canvas.getContext('2d')!;
  const gradient = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  gradient.addColorStop(0, sky); gradient.addColorStop(1, lighten(sky, 0.16));
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, WIDTH, VIEW.height);
  // Paper grain, then stars of a few sizes.
  for (let i = 0; i < 2200; i++) {
    ctx.fillStyle = `rgba(247, 242, 231, ${noise(i) * 0.04})`;
    ctx.fillRect(noise(i + 0.3) * WIDTH, noise(i + 0.7) * VIEW.height, 2, 2);
  }
  for (let i = 0; i < 160; i++) {
    ctx.fillStyle = `rgba(255, 250, 225, ${0.35 + noise(i + 9) * 0.6})`;
    ctx.beginPath(); ctx.arc(noise(i + 1.1) * WIDTH, noise(i + 2.2) * VIEW.height, 0.8 + noise(i + 3.3) * 1.6, 0, Math.PI * 2); ctx.fill();
  }
  // A ringed planet far away, in the corner.
  const [px, py, pr] = [1080, 110, 52];
  wash(ctx, '#e8a35a', 0.95, () => { ctx.beginPath(); ctx.arc(px, py, pr, 0, Math.PI * 2); ctx.fill(); });
  wash(ctx, '#c97a3c', 0.6, () => { ctx.fillRect(px - pr, py - 8, pr * 2, 12); });
  inkPath(ctx, circlePoints(px, py, pr), 3, 2);
  ctx.save(); ctx.translate(px, py); ctx.rotate(-0.3);
  inkPath(ctx, circlePoints(0, 0, 1, 32).map(([x, y]) => [x * pr * 1.7, y * pr * 0.35]), 4, 2.5);
  ctx.restore();
  return canvas;
}

// Lumpy grey rocks drifting past, outlined in ink.
function asteroid(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, seed: number) {
  const points: [number, number][] = Array.from({ length: 11 }, (_, i) => {
    const a = (i / 10) * Math.PI * 2;
    const r = size * (0.75 + noise(seed + i) * 0.35);
    return [x + Math.cos(a) * r, y + Math.sin(a) * r];
  });
  wash(ctx, '#8d8a96', 0.95, () => { ctx.beginPath(); points.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py))); ctx.fill(); });
  inkPath(ctx, points, seed, 2);
  wash(ctx, '#6d6a76', 0.9, () => { ctx.beginPath(); ctx.arc(x - size * 0.25, y - size * 0.15, size * 0.22, 0, Math.PI * 2); ctx.fill(); });
}

function project(ring: Pick<Ring, 'x' | 'y' | 'z'>, world: World) {
  const scale = 1 / (1 + ring.z * 5);
  return {
    x: VIEW.centreX + (ring.x - world.craft.x) * VIEW.unitX * scale,
    y: VIEW.centreY + (ring.y - world.craft.y) * VIEW.unitY * scale,
    rx: RING_RADIUS * VIEW.unitX * scale, ry: RING_RADIUS * VIEW.unitY * scale * 1.6, scale,
  };
}

// A glowing golden gate with white lights round it.
function drawRing(ctx: CanvasRenderingContext2D, ring: Ring, world: World) {
  const p = project(ring, world);
  ctx.save();
  ctx.globalAlpha = Math.min(1, (1 - ring.z) * 3);
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = Math.max(6, 60 * p.scale);
  ctx.globalAlpha *= 0.25;
  ctx.beginPath(); ctx.ellipse(p.x, p.y, p.rx, p.ry, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.globalAlpha = Math.min(1, (1 - ring.z) * 3);
  ctx.lineWidth = Math.max(3, 22 * p.scale);
  ctx.beginPath(); ctx.ellipse(p.x, p.y, p.rx, p.ry, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = PAPER;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + ring.id + (Math.floor(world.tick / 20) % 2) * (Math.PI / 12);
    ctx.beginPath(); ctx.arc(p.x + Math.cos(a) * p.rx, p.y + Math.sin(a) * p.ry, Math.max(1, 5 * p.scale), 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

// A hazard flying towards the craft: the same lumpy rock, squashed to the view's shape and fading in from far away.
function drawRock(ctx: CanvasRenderingContext2D, rock: Asteroid, world: World) {
  const p = project(rock, world);
  ctx.save();
  ctx.globalAlpha = Math.min(1, (1 - rock.z) * 3);
  ctx.translate(p.x, p.y);
  ctx.scale(1, p.ry / p.rx);
  asteroid(ctx, 0, 0, ASTEROID_RADIUS * VIEW.unitX * p.scale * 0.95, rock.id * 13 + 5);
  ctx.restore();
}

function drawView(ctx: CanvasRenderingContext2D, world: World, sky: string) {
  // An open fault rocks the whole view harder the longer it is left; the craft also leans into its turns.
  const m = unrest(world);
  const roll = world.craft.vx * 0.12 + Math.sin(world.tick / 9) * 0.035 * m;
  const shakeX = (noise(world.tick) - 0.5) * 10 * m;
  const shakeY = (noise(world.tick + 0.5) - 0.5) * 8 * m;
  ctx.save();
  ctx.beginPath(); ctx.rect(0, 0, WIDTH, VIEW.height); ctx.clip();
  ctx.translate(VIEW.centreX + shakeX, VIEW.centreY + shakeY);
  ctx.rotate(roll);
  ctx.translate(-VIEW.centreX, -VIEW.centreY);
  if (!space || spaceSky !== sky) { space = drawSpace(sky); spaceSky = sky; }
  ctx.drawImage(space, -80, -60, WIDTH + 160, VIEW.height + 120);
  // A big planet below moves against the craft, so climbing and turning read as movement.
  const top = VIEW.height - 80 - world.craft.y * 70;
  const shift = -world.craft.x * 80;
  wash(ctx, '#5f9b8a', 1, () => { ctx.beginPath(); ctx.ellipse(VIEW.centreX + shift, top + 900, 1300, 900, 0, 0, Math.PI * 2); ctx.fill(); });
  for (let i = 0; i < 7; i++) {
    const cx = VIEW.centreX + shift * 1.2 + (noise(i + 70) - 0.5) * 1400, cy = top + 30 + noise(i + 71) * 60, r = 14 + noise(i + 72) * 26;
    wash(ctx, '#4b8274', 1, () => { ctx.beginPath(); ctx.ellipse(cx, cy, r, r * 0.35, 0, 0, Math.PI * 2); ctx.fill(); });
  }
  inkPath(ctx, Array.from({ length: 41 }, (_, i) => {
    const a = Math.PI * 1.5 + (i / 40 - 0.5) * 1.6;
    return [VIEW.centreX + shift + Math.cos(a) * 1300, top + 900 + Math.sin(a) * 900] as [number, number];
  }), 60, 3);
  // Rings and asteroids share the sky, the far ones first.
  const arrivals: { z: number; draw: () => void }[] = [
    ...world.rings.map(ring => ({ z: ring.z, draw: () => drawRing(ctx, ring, world) })),
    ...world.asteroids.map(rock => ({ z: rock.z, draw: () => drawRock(ctx, rock, world) })),
  ];
  for (const arrival of arrivals.sort((a, b) => b.z - a.z)) arrival.draw();
  ctx.restore();
  // The spacecraft's red nose, with a white stripe, stays put at the bottom of the window.
  const cx = VIEW.centreX, base = VIEW.height;
  const nose: [number, number][] = Array.from({ length: 13 }, (_, i) => {
    const a = Math.PI - (i / 12) * Math.PI;
    return [cx + Math.cos(a) * 120, base - Math.sin(a) * 88];
  });
  wash(ctx, BRICK, 1, () => { ctx.beginPath(); nose.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.fill(); });
  wash(ctx, PAPER, 0.9, () => { ctx.beginPath(); ctx.ellipse(cx, base, 70, 44, 0, Math.PI, 0); ctx.fill(); });
  wash(ctx, BRICK, 1, () => { ctx.beginPath(); ctx.ellipse(cx, base, 48, 26, 0, Math.PI, 0); ctx.fill(); });
  inkPath(ctx, nose, 70, 3);
  // Sparks fly off the nose while something is malfunctioning.
  for (let i = 0; i < Math.round(m * 2); i++) {
    const a = noise(world.tick * 0.37 + i) * Math.PI;
    const r = 90 + noise(world.tick * 0.53 + i) * 40;
    wash(ctx, GOLD, 1, () => { ctx.beginPath(); ctx.arc(cx + Math.cos(a) * r, base - Math.sin(a) * r * 0.75, 4, 0, Math.PI * 2); ctx.fill(); });
  }
  if (world.flight === 'crashed') {
    ctx.fillStyle = 'rgba(210, 73, 59, 0.45)';
    ctx.fillRect(0, 0, WIDTH, VIEW.height);
  }
  // A small cross shows where the craft will pass.
  inkPath(ctx, [[cx - 16, VIEW.centreY], [cx + 16, VIEW.centreY]], 72, 2);
  inkPath(ctx, [[cx, VIEW.centreY - 16], [cx, VIEW.centreY + 16]], 73, 2);
  // Window frame, with rounded corners like a porthole.
  ctx.lineWidth = 16; ctx.strokeStyle = INK;
  ctx.beginPath(); ctx.roundRect(8, 8, WIDTH - 16, VIEW.height - 8, 40); ctx.stroke();
}

function drawPart(ctx: CanvasRenderingContext2D, colour: PartColour, x: number, y: number, world: World, r = 40) {
  const fault = world.fault?.colour === colour ? world.fault : null;
  const flash = fault && Math.floor(world.tick / 30) % 2 === 0;
  // A cog: a wash with teeth, outlined in ink.
  const teeth = 8;
  const points: [number, number][] = [];
  for (let i = 0; i <= teeth * 2; i++) {
    const a = (i / (teeth * 2)) * Math.PI * 2;
    const rr = i % 2 ? r : r * 1.22;
    points.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr]);
  }
  wash(ctx, PART_COLOURS_CSS[colour], fault ? (flash ? 1 : 0.45) : 0.9, () => {
    ctx.beginPath(); points.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py))); ctx.fill();
  });
  inkPath(ctx, points, 200 + x, 2.4, true);
  wash(ctx, PAPER, 1, () => { ctx.beginPath(); ctx.arc(x, y, r * 0.3, 0, Math.PI * 2); ctx.fill(); });
  inkPath(ctx, circlePoints(x, y, r * 0.3, 12), 210 + x, 2);
  if (!fault) return;
  // What is wrong, drawn big on the part: a reset arrow (with the code's digits entered), a crack, a question mark or a pressure arrow.
  ctx.font = `bold ${Math.round(r * 1.15)}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round'; ctx.lineWidth = 8; ctx.strokeStyle = PAPER; ctx.fillStyle = INK;
  const glyph = (text: string, gx: number, gy: number) => { ctx.strokeText(text, gx, gy); ctx.fillText(text, gx, gy); };
  if (fault.kind === 'loose') {
    glyph('↻', x, y);
    ctx.font = `bold 18px ${FONT}`;
    glyph('●'.repeat(fault.entered) + '○'.repeat(fault.code.length - fault.entered), x, y + r * 1.75);
  } else if (fault.kind === 'worn') {
    ctx.lineWidth = 10; ctx.strokeStyle = PAPER;
    const k = r / 40;
    const crack: [number, number][] = [[x - 30 * k, y - 34 * k], [x - 8 * k, y - 10 * k], [x - 18 * k, y + 4 * k], [x + 6 * k, y + 30 * k]];
    ctx.beginPath(); crack.forEach(([cx, cy], i) => (i ? ctx.lineTo(cx, cy) : ctx.moveTo(cx, cy))); ctx.stroke();
    inkPath(ctx, crack, 220 + x, 5);
  } else if (fault.kind === 'fetch') {
    glyph('?', x, y);
  } else {
    glyph('⇅', x, y);
  }
}

const PANEL = '#3d4656';
const CONSOLE = '#2b313d';
const LABEL = '#c7cfdc';

// A panel set into the dashboard: a raised plate with a small engraved label.
function panel(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, label: string, seed: number) {
  wash(ctx, PANEL, 1, () => { ctx.beginPath(); ctx.roundRect(x, y, width, height, 18); ctx.fill(); });
  inkPath(ctx, [[x, y], [x + width, y], [x + width, y + height], [x, y + height], [x, y]], seed, 2.5);
  ctx.fillStyle = LABEL; ctx.font = `bold 15px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label.toUpperCase(), x + width / 2, y + 18);
}

// A round instrument: a white face with ticks over three quarters of a turn, from 0 (bottom left) to 1 (bottom right).
const SWEEP = Math.PI * 1.5;
const at = (value: number) => Math.PI * 0.75 + value * SWEEP;
function dialFace(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, seed: number) {
  wash(ctx, PAPER, 1, () => { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); });
  inkPath(ctx, circlePoints(x, y, r, 32), seed, 2.5);
  for (let i = 0; i <= 10; i++) {
    const a = at(i / 10), inner = i % 5 ? r - 9 : r - 15;
    inkPath(ctx, [[x + Math.cos(a) * inner, y + Math.sin(a) * inner], [x + Math.cos(a) * (r - 3), y + Math.sin(a) * (r - 3)]], seed + 1 + i, 1.6);
  }
}
function needle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, value: number, seed: number) {
  const a = at(Math.max(0, Math.min(1, value)));
  inkPath(ctx, [[x, y], [x + Math.cos(a) * (r - 12), y + Math.sin(a) * (r - 12)]], seed, 4);
  wash(ctx, INK, 1, () => { ctx.beginPath(); ctx.arc(x, y, 7, 0, Math.PI * 2); ctx.fill(); });
}

// The pressure gauge. The green zone only appears while the pressure is wrong; that is what the pilot talks the engineer to.
function drawGauge(ctx: CanvasRenderingContext2D, world: World, x: number, y: number, r: number) {
  dialFace(ctx, x, y, r, 300);
  if (world.fault?.kind === 'pressure') {
    const target = world.fault.target;
    ctx.lineWidth = 14; ctx.strokeStyle = PART_COLOURS_CSS.green;
    ctx.beginPath(); ctx.arc(x, y, r - 20, at(target - DIAL_TOLERANCE * 1.5), at(target + DIAL_TOLERANCE * 1.5)); ctx.stroke();
  }
  needle(ctx, x, y, r, world.dial, 330);
}

// The fuse: full when a fault opens, burning down to the bottom until the engine blows up; red for the last five seconds.
function drawFuse(ctx: CanvasRenderingContext2D, world: World, x: number, y: number, r: number) {
  dialFace(ctx, x, y, r, 340);
  ctx.lineWidth = 10; ctx.strokeStyle = BRICK;
  ctx.beginPath(); ctx.arc(x, y, r - 18, at(0), at(0.25)); ctx.stroke();
  const left = fuseLeft(world);
  const share = left === null || !world.fault ? 1 : left / fuseSeconds(world.settings, world.fault.kind);
  needle(ctx, x, y, r, share, 360);
  if (left !== null) {
    ctx.fillStyle = left <= 5 && Math.floor(world.tick / 30) % 2 === 0 ? BRICK : INK;
    ctx.font = `bold 22px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(`${Math.ceil(left)}`, x, y + r * 0.5);
  }
}

// What the board computer says, line by line, in capitals: what is wrong, how long until the engine blows up,
// how hard the craft shakes; or that everything is fine.
export function computerLines(world: World): string[] {
  if (world.flight === 'crashed') return [t(world.wreck === 'engine' ? 'computer.exploded' : 'computer.crashed')];
  if (world.flight === 'docked') return [t('computer.docked')];
  const fault = world.fault;
  if (!fault) return [t('computer.ok'), t('computer.watch')];
  const colour = colourName(fault.colour);
  const lines = [
    fault.kind === 'loose' ? t('computer.loose', { colour, entered: fault.entered, length: fault.code.length })
      : fault.kind === 'worn' ? t('computer.worn', { colour })
      : fault.kind === 'fetch' ? t('computer.fetch', { object: objectName(fault.object) })
      : t('computer.pressure', { percent: Math.round(Math.max(0, 1 - Math.abs(world.dial - fault.target)) * 100) }),
  ];
  const left = fuseLeft(world);
  if (left !== null) lines.push(t('computer.fuse', { seconds: Math.ceil(left) }));
  if (world.malfunction > 0) lines.push(t('computer.shaking', { level: world.malfunction, max: MAX_MALFUNCTION }));
  return lines;
}

// The board computer's screen: green letters on a dark screen, or the engineer's camera with the first line beneath.
function drawComputer(ctx: CanvasRenderingContext2D, world: World, x: number, y: number, width: number, height: number, camera: Overlay['camera']) {
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x, y, width, height, 12); ctx.clip();
  ctx.fillStyle = '#0c1f12'; ctx.fillRect(x, y, width, height);
  const lines = computerLines(world).map(line => line.toUpperCase());
  const urgent = world.fault !== null || world.flight === 'crashed';
  const blink = Math.floor(world.tick / 40) % 2 === 0;
  ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  if (camera && camera.video.videoWidth) {
    // The picture fills the screen above one line of status.
    const strip = 34;
    const room = { width, height: height - strip };
    const scale = Math.max(room.width / camera.video.videoWidth, room.height / camera.video.videoHeight);
    const w = camera.video.videoWidth * scale, h = camera.video.videoHeight * scale;
    ctx.drawImage(camera.video, x + (room.width - w) / 2, y + (room.height - h) / 2, w, h);
    ctx.fillStyle = '#0c1f12'; ctx.fillRect(x, y + height - strip, width, strip);
    const tag = `● ${camera.label}`.toUpperCase();
    ctx.font = `bold 18px ${COMPUTER_FONT}`;
    ctx.fillStyle = 'rgba(12, 31, 18, 0.8)'; ctx.fillRect(x + 8, y + 8, ctx.measureText(tag).width + 16, 30);
    ctx.fillStyle = '#ff6a5a'; ctx.fillText(tag, x + 16, y + 14);
    ctx.fillStyle = urgent ? '#ffd27a' : '#8dff9a';
    ctx.fillText(lines[0], x + 12, y + height - strip + 8, width - 24);
  } else {
    ctx.font = `bold 15px ${COMPUTER_FONT}`; ctx.fillStyle = '#4fae5c';
    ctx.fillText(t('computer.title').toUpperCase(), x + 14, y + 12);
    ctx.font = `bold 21px ${COMPUTER_FONT}`;
    lines.forEach((line, index) => {
      ctx.fillStyle = index === 0 && urgent ? (blink ? '#ffd27a' : '#c99a4a') : '#8dff9a';
      ctx.fillText(`> ${line}${index === lines.length - 1 && blink ? ' _' : ''}`, x + 14, y + 42 + index * 34, width - 28);
    });
  }
  // Scan lines, for the feel of an old screen.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.12)';
  for (let row = y; row < y + height; row += 4) ctx.fillRect(x, row, width, 1);
  ctx.restore();
  inkPath(ctx, [[x, y], [x + width, y], [x + width, y + height], [x, y + height], [x, y]], 380, 3);
}
const COMPUTER_FONT = '"DejaVu Sans Mono", Menlo, Consolas, monospace';

function drawDashboard(ctx: CanvasRenderingContext2D, world: World, overlay: Overlay) {
  const top = DASH.top;
  // The console under the window, with a glare shield along its top edge that holds the caution lights.
  wash(ctx, CONSOLE, 1, () => ctx.fillRect(0, top, WIDTH, HEIGHT - top));
  wash(ctx, '#1f242e', 1, () => { ctx.beginPath(); ctx.moveTo(0, top); ctx.lineTo(WIDTH, top); ctx.lineTo(WIDTH - 40, top + 34); ctx.lineTo(40, top + 34); ctx.closePath(); ctx.fill(); });
  inkPath(ctx, [[0, top], [WIDTH, top]], 410, 4);
  inkPath(ctx, [[40, top + 34], [WIDTH - 40, top + 34]], 411, 2);
  // Caution lights: one per level of malfunction, flashing while the craft shakes.
  ctx.fillStyle = LABEL; ctx.font = `bold 14px ${FONT}`; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
  ctx.fillText(t('dash.caution').toUpperCase(), 560, top + 17);
  for (let i = 0; i < MAX_MALFUNCTION; i++) {
    const lit = i < world.malfunction && Math.floor(world.tick / 20) % 2 === 0;
    const x = 590 + i * 50, y = top + 17;
    wash(ctx, lit ? '#ff4a3a' : '#5a3a34', 1, () => { ctx.beginPath(); ctx.roundRect(x - 18, y - 9, 36, 18, 6); ctx.fill(); });
    inkPath(ctx, [[x - 18, y - 9], [x + 18, y - 9], [x + 18, y + 9], [x - 18, y + 9], [x - 18, y - 9]], 420 + i, 1.5);
  }
  // Each part's own lamp: green while it works, red while it is the broken one.
  const row = top + 48, height = HEIGHT - row - 14;
  panel(ctx, 16, row, 372, height, t('dash.engine'), 440);
  PART_COLOURS.forEach((colour, i) => {
    const x = 64 + i * 92;
    drawPart(ctx, colour, x, row + 112, world, 30);
    const broken = world.fault?.colour === colour;
    wash(ctx, broken ? '#ff4a3a' : '#7fd36a', broken && Math.floor(world.tick / 20) % 2 ? 0.4 : 1, () => { ctx.beginPath(); ctx.arc(x, row + 48, 7, 0, Math.PI * 2); ctx.fill(); });
  });
  panel(ctx, 400, row, 196, height, t('dash.pressure'), 450);
  drawGauge(ctx, world, 498, row + 124, 74);
  panel(ctx, 608, row, 400, height, '', 460);
  drawComputer(ctx, world, 620, row + 12, 376, height - 24, overlay.camera);
  panel(ctx, 1020, row, 244, height, t('dash.fuse'), 470);
  drawFuse(ctx, world, 1082, row + 98, 52);
  // The readouts: rings, seconds left, the level, the pilot and the best score.
  ctx.fillStyle = PAPER; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.font = `bold 28px ${FONT}`;
  ctx.fillText(`◯ ${world.collected}`, 1150, row + 70);
  ctx.fillText(`⏱ ${secondsLeft(world)}`, 1150, row + 110);
  ctx.font = `bold 18px ${FONT}`;
  if (overlay.level !== null) ctx.fillText(t('tv.cockpit.levelShort', { level: overlay.level }), 1150, row + 146);
  ctx.fillText(t('tv.cockpit.pilot', { name: overlay.pilotName }), 1036, row + 178, 214);
  ctx.fillText(t('pilot.best', { best: Math.max(overlay.best, world.collected) }), 1036, row + 204, 214);
  if (overlay.now < overlay.hornUntil) {
    ctx.save(); ctx.translate(1000, 120); ctx.rotate(-0.08);
    wash(ctx, PAPER, 0.95, () => { ctx.beginPath(); ctx.ellipse(0, 0, 150, 60, 0, 0, Math.PI * 2); ctx.fill(); });
    inkPath(ctx, circlePoints(0, 0, 1, 24).map(([px, py]) => [px * 150, py * 60]), 430, 3);
    ctx.fillStyle = INK; ctx.font = `bold 52px ${FONT}`; ctx.textAlign = 'center';
    ctx.fillText(t('tv.cockpit.toot'), 0, 4);
    ctx.restore();
  }
}

// The mission label across the top of the window: a dot in the part's colour, the job, and below it the next
// step with the device to use. A loose part's reset code follows the job as digits on their buttons' colours,
// ticked off as they are entered; a bar along the bottom burns down until the engine blows up.
function drawMission(ctx: CanvasRenderingContext2D, world: World, job: string, step: string | null, notice: boolean) {
  const fault = notice ? null : world.fault;
  const flash = !fault || Math.floor(world.tick / 30) % 2 === 0;
  const CHIP = 38;
  const chips = fault?.kind === 'loose' ? fault.code.length : 0;
  ctx.save();
  const title = notice ? '' : t('mission.title');
  ctx.font = `bold 20px ${FONT}`;
  const titleWidth = ctx.measureText(title).width;
  ctx.font = `bold 30px ${FONT}`;
  const jobWidth = ctx.measureText(job).width + (chips ? chips * CHIP + 14 : 0);
  ctx.font = `bold 22px ${FONT}`;
  const stepWidth = step ? ctx.measureText(step).width : 0;
  const width = Math.min(WIDTH - 120, Math.max(jobWidth + titleWidth + 20, stepWidth) + 130);
  const x = (WIDTH - width) / 2, y = 26, height = step ? 96 : 62;
  const textX = x + 62, maxText = width - 100;
  ctx.globalAlpha = 0.94;
  wash(ctx, PAPER, 1, () => { ctx.beginPath(); ctx.roundRect(x, y, width, height, 24); ctx.fill(); });
  ctx.globalAlpha = 1;
  inkPath(ctx, [[x, y], [x + width, y], [x + width, y + height], [x, y + height], [x, y]], 500, 2.5);
  const firstLine = y + 31;
  if (fault) {
    wash(ctx, PART_COLOURS_CSS[fault.colour], flash ? 1 : 0.4, () => { ctx.beginPath(); ctx.arc(x + 34, firstLine, 15, 0, Math.PI * 2); ctx.fill(); });
    inkPath(ctx, circlePoints(x + 34, firstLine, 15, 14), 501, 2);
  }
  ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
  ctx.fillStyle = GREEN; ctx.font = `bold 20px ${FONT}`;
  ctx.fillText(title, textX, firstLine);
  ctx.fillStyle = INK; ctx.font = `bold 30px ${FONT}`;
  const jobX = textX + titleWidth + 20;
  ctx.fillText(job, jobX, firstLine + 2, maxText - titleWidth - 20 - (chips ? chips * CHIP + 14 : 0));
  if (fault?.kind === 'loose') {
    const chipsX = Math.min(jobX + ctx.measureText(job).width + 30, x + width - 24 - chips * CHIP);
    fault.code.forEach((digit, index) => {
      const cx = chipsX + index * CHIP;
      const done = index < fault.entered;
      wash(ctx, PART_COLOURS_CSS[PART_COLOURS[digit - 1]], done ? 0.35 : 1, () => { ctx.beginPath(); ctx.arc(cx, firstLine, 16, 0, Math.PI * 2); ctx.fill(); });
      inkPath(ctx, circlePoints(cx, firstLine, 16, 14), 510 + index, 2);
      ctx.fillStyle = INK; ctx.font = `bold 24px ${FONT}`; ctx.textAlign = 'center';
      ctx.fillText(done ? '✓' : String(digit), cx, firstLine + 1);
    });
    ctx.textAlign = 'left';
  }
  // The fuse: a bar that burns down, red and flashing for the last five seconds.
  const left = notice ? null : fuseLeft(world);
  if (fault && left !== null) {
    const share = left / fuseSeconds(world.settings, fault.kind);
    const urgent = left <= 5;
    if (!urgent || flash) wash(ctx, urgent ? BRICK : GOLD, 1, () => { ctx.beginPath(); ctx.roundRect(x + 24, y + height - 12, (width - 48) * share, 6, 3); ctx.fill(); });
  }
  if (step) {
    ctx.fillStyle = INK; ctx.font = `bold 22px ${FONT}`;
    ctx.fillText(step, textX, y + 70, maxText);
  }
  ctx.restore();
}

export function render(ctx: CanvasRenderingContext2D, world: World, overlay: Overlay): void {
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  drawView(ctx, world, overlay.sky);
  if (world.flight === 'flying') drawMission(ctx, world, overlay.notice ?? overlay.mission.job, overlay.notice ? null : overlay.mission.step, overlay.notice !== null);
  drawDashboard(ctx, world, overlay);
}
