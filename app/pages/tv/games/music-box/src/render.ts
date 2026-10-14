// The TV's picture of the song: a turning music-box drum in the middle, the six members of the band around it,
// lit while they play and flashing on their notes, all in the song's colour.
import { BAND_SLOTS } from '#shared/protocol.ts';
import type { BandSlot, MusicBoxDirection, SongColour, ThingSound, ThingStep } from '#shared/protocol.ts';
import { rowIndex } from '#shared/music-box.ts';
import { t } from '#shared/i18n.ts';
import { STEPS } from './composer.ts';
import type { Played } from './engine.ts';

export const WIDTH = 1280;
export const HEIGHT = 720;
const CENTRE = { x: 640, y: 395 };
const FONT = '"URW Gothic", "Century Gothic", "Avenir Next", sans-serif';

type Rgb = [number, number, number];
// The deep and the bright end of each colour's sky.
const SKY: Record<SongColour, { deep: Rgb; bright: Rgb; light: Rgb }> = {
  red: { deep: [52, 10, 22], bright: [176, 44, 48], light: [255, 196, 170] },
  yellow: { deep: [70, 44, 6], bright: [222, 160, 30], light: [255, 236, 170] },
  green: { deep: [10, 42, 28], bright: [62, 140, 80], light: [210, 245, 190] },
  blue: { deep: [8, 14, 48], bright: [56, 90, 190], light: [190, 210, 255] },
};

// What the picture has eased towards, so a new colour washes in rather than jumping.
export type View = { deep: Rgb; bright: Rgb; light: Rgb; glow: Record<BandSlot, number>; beat: number; sparks: Spark[] };
type Spark = { x: number; y: number; vx: number; vy: number; life: number; size: number };

export const createView = (): View => ({
  ...structuredClone(SKY.yellow),
  glow: Object.fromEntries(BAND_SLOTS.map(slot => [slot, 0])) as Record<BandSlot, number>,
  beat: 0, sparks: [],
});

const mix = (from: Rgb, to: Rgb, amount: number): Rgb => from.map((value, i) => value + (to[i] - value) * amount) as Rgb;
const css = ([r, g, b]: Rgb, alpha = 1) => `rgba(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)}, ${alpha})`;

// The band stands in two columns of three either side of the drum, in the Stream Deck's order.
function podPlace(slot: BandSlot) {
  const index = BAND_SLOTS.indexOf(slot);
  return { x: CENTRE.x + (index < 3 ? -1 : 1) * 430, y: CENTRE.y + ((index % 3) - 1) * 190 - 20 };
}

// Moves the view on by `seconds`: colours ease, flashes fade, and every note that has just sounded lights its pod.
export function stepView(view: View, colour: SongColour, fresh: Played[], seconds: number, motion: 'full' | 'reduced'): View {
  const ease = 1 - Math.exp(-seconds * 2.5);
  const glow = { ...view.glow };
  for (const slot of BAND_SLOTS) glow[slot] = Math.max(0, glow[slot] - seconds * 4);
  let beat = Math.max(0, view.beat - seconds * 5);
  const sparks = view.sparks
    .map(spark => ({ ...spark, x: spark.x + spark.vx * seconds, y: spark.y + spark.vy * seconds, life: spark.life - seconds }))
    .filter(spark => spark.life > 0);
  for (const hit of fresh) {
    glow[hit.slot] = Math.max(glow[hit.slot], hit.velocity);
    if (hit.voice === 'kick') beat = 1;
    if (motion === 'full' && hit.slot !== 'beat' && sparks.length < 120) {
      const place = podPlace(hit.slot);
      const out = Math.atan2(place.y - CENTRE.y, place.x - CENTRE.x) + (Math.random() - 0.5) * 1.2;
      sparks.push({ x: place.x, y: place.y, vx: Math.cos(out) * 120, vy: Math.sin(out) * 120 - 40, life: 0.9, size: 4 + hit.velocity * 5 });
    }
  }
  return {
    deep: mix(view.deep, SKY[colour].deep, ease), bright: mix(view.bright, SKY[colour].bright, ease), light: mix(view.light, SKY[colour].light, ease),
    glow, beat: motion === 'full' ? beat : 0, sparks,
  };
}

export function render(ctx: CanvasRenderingContext2D, view: View, box: MusicBoxDirection, position: { bar: number; step: number } | undefined, state: 'waiting' | 'playing') {
  const sky = ctx.createLinearGradient(0, 0, 0, HEIGHT);
  sky.addColorStop(0, css(view.deep));
  sky.addColorStop(1, css(mix(view.deep, view.bright, 0.55 + view.beat * 0.15)));
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  drawHeader(ctx, view, box);
  drawDrum(ctx, view, position, state);
  for (const slot of BAND_SLOTS) drawPod(ctx, view, box, slot, position);
  for (const spark of view.sparks) {
    ctx.fillStyle = css(view.light, Math.min(1, spark.life * 1.4));
    ctx.beginPath();
    ctx.arc(spark.x, spark.y, spark.size * spark.life, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawHeader(ctx: CanvasRenderingContext2D, view: View, box: MusicBoxDirection) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = css(view.light);
  ctx.font = `bold 44px ${FONT}`;
  ctx.fillText(t(`tv.musicBox.colour.${box.colour}`), CENTRE.x, 52);
  ctx.font = `bold 24px ${FONT}`;
  ctx.fillStyle = css(view.light, 0.75);
  ctx.fillText(t(`tv.musicBox.part.${box.part}`), CENTRE.x, 92);
}

// The music box's drum: pins around the rim, one for each sixteenth, and a comb that lights the pin passing it.
function drawDrum(ctx: CanvasRenderingContext2D, view: View, position: { bar: number; step: number } | undefined, state: 'waiting' | 'playing') {
  const radius = 132 + view.beat * 6;
  ctx.fillStyle = css(view.deep, 0.75);
  ctx.strokeStyle = css(view.light, 0.9);
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(CENTRE.x, CENTRE.y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  const step = position && state === 'playing' ? position.step : 0;
  for (let pin = 0; pin < STEPS; pin++) {
    const angle = -Math.PI / 2 + ((pin - step) * Math.PI * 2) / STEPS;
    const near = state === 'playing' ? Math.max(0, 1 - Math.abs(((pin - step + STEPS + STEPS / 2) % STEPS) - STEPS / 2)) : 0;
    ctx.fillStyle = css(mix(view.bright, view.light, 0.4 + near * 0.6));
    ctx.beginPath();
    ctx.arc(CENTRE.x + Math.cos(angle) * (radius - 26), CENTRE.y + Math.sin(angle) * (radius - 26), pin % 4 === 0 ? 11 : 7, 0, Math.PI * 2);
    ctx.fill();
  }
  // The comb at the top, where the pins are played.
  ctx.fillStyle = css(view.light);
  ctx.beginPath();
  ctx.moveTo(CENTRE.x - 16, CENTRE.y - radius - 26);
  ctx.lineTo(CENTRE.x + 16, CENTRE.y - radius - 26);
  ctx.lineTo(CENTRE.x, CENTRE.y - radius + 2);
  ctx.closePath();
  ctx.fill();
  // Four dots under the drum say which bar of the four is playing.
  for (let bar = 0; bar < 4; bar++) {
    const lit = position && state === 'playing' && position.bar % 4 === bar;
    ctx.fillStyle = css(view.light, lit ? 1 : 0.3);
    ctx.beginPath();
    ctx.arc(CENTRE.x - 45 + bar * 30, CENTRE.y + 18, lit ? 9 : 7, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPod(ctx: CanvasRenderingContext2D, view: View, box: MusicBoxDirection, slot: BandSlot, position: { bar: number; step: number } | undefined) {
  const { x, y } = podPlace(slot);
  const isThing = slot === 'thing-1' || slot === 'thing-2';
  const row = isThing ? box.things[slot] : null;
  // A row shows the thing playing now in its pod, and the whole row underneath.
  const playing = row && position ? rowIndex(row, position.bar, Math.floor(position.step / 2)) : 0;
  const step = row ? row[playing] : null;
  const thing = step && step !== 'rest' ? step : row?.find((item): item is ThingSound => item !== 'rest') ?? null;
  const on = box.slots[slot] === 'on' && (!isThing || row !== null);
  const glow = on ? view.glow[slot] : 0;
  const radius = 62 + glow * 10;
  if (glow > 0) {
    ctx.fillStyle = css(view.light, glow * 0.35);
    ctx.beginPath();
    ctx.arc(x, y, radius + 22, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = on ? css(mix(view.bright, view.light, 0.25 + glow * 0.5)) : css(view.deep, 0.8);
  ctx.strokeStyle = css(view.light, on ? 1 : 0.4);
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(radius / 62, radius / 62);
  ctx.fillStyle = on ? css(view.deep) : css(view.light, 0.4);
  ctx.strokeStyle = ctx.fillStyle;
  drawShape(ctx, slot, thing);
  ctx.restore();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `bold 22px ${FONT}`;
  ctx.fillStyle = css(view.light, on ? 1 : 0.5);
  ctx.fillText(t(`tv.musicBox.slot.${isThing ? 'thing' : slot}`), x, y + 92);
  if (row && row.length > 1) drawRow(ctx, view, row, playing, x, y, on);
}

// The row beside its pod, towards the drum: a small shape per step, a dot for a rest, the playing step lit.
function drawRow(ctx: CanvasRenderingContext2D, view: View, row: ThingStep[], playing: number, x: number, y: number, on: boolean) {
  // Between the pod and the drum: short rows get big steps, a full row of eight still fits.
  const size = Math.min(48, 216 / row.length);
  const left = x - 76 - row.length * size;
  for (const [i, step] of row.entries()) {
    const cx = left + i * size + size / 2;
    const lit = on && i === playing;
    ctx.save();
    ctx.translate(cx, y);
    const scale = (size / 90) * (lit ? 1.25 : 0.9);
    ctx.scale(scale, scale);
    ctx.fillStyle = css(view.light, lit ? 1 : on ? 0.6 : 0.3);
    ctx.strokeStyle = ctx.fillStyle;
    if (step === 'rest') { ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.fill(); } else drawShape(ctx, 'thing-1', step);
    ctx.restore();
  }
}

// The same shapes as the Stream Deck's keys, in a box from -40 to 40.
function drawShape(ctx: CanvasRenderingContext2D, slot: BandSlot, thing: ThingSound | null) {
  const circle = (cx: number, cy: number, r: number) => { ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill(); };
  const line = (x0: number, y0: number, x1: number, y1: number, width: number) => {
    ctx.lineWidth = width; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  };
  const triangle = (points: [number, number][]) => {
    ctx.beginPath(); ctx.moveTo(...points[0]); ctx.lineTo(...points[1]); ctx.lineTo(...points[2]); ctx.closePath(); ctx.fill();
  };
  if (slot === 'beat') {
    ctx.fillRect(-24, -6, 48, 30);
    circle(0, -6, 24);
    line(-20, -34, -6, -16, 4);
    line(20, -34, 6, -16, 4);
  } else if (slot === 'bass') {
    circle(0, 0, 30);
    ctx.save(); ctx.globalAlpha = 0.45; ctx.fillStyle = 'black'; circle(0, 0, 19); ctx.restore();
    circle(0, 0, 8);
  } else if (slot === 'chords') {
    for (const y of [-20, 0, 20]) ctx.fillRect(-30, y - 6, 60, 12);
  } else if (slot === 'tune') {
    circle(-8, 18, 12);
    line(4, 18, 4, -28, 5);
    triangle([[4, -30], [22, -20], [4, -12]]);
  } else if (thing === 'ring') {
    triangle([[0, -30], [-25, 18], [25, 18]]);
    circle(0, 24, 7);
  } else if (thing === 'thump') {
    circle(0, 4, 30);
  } else if (thing === 'snap') {
    triangle([[-32, -20], [0, 0], [-32, 20]]);
    triangle([[32, -20], [0, 0], [32, 20]]);
  } else if (thing === 'bounce') {
    circle(0, -18, 13);
    line(-30, 28, 30, 28, 5);
    line(-14, 12, -8, 0, 3);
    line(14, 12, 8, 0, 3);
  } else if (thing === 'mystery') {
    circle(0, -12, 17);
    ctx.save(); ctx.globalAlpha = 0.6; ctx.fillStyle = 'black'; circle(0, -12, 8); ctx.restore();
    ctx.fillRect(-4, 2, 8, 14);
    circle(0, 26, 5);
  } else {
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      circle(Math.cos(a) * 28, Math.sin(a) * 28, 3.5);
    }
  }
}
