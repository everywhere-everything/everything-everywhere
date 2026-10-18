// Recognises the colour of a part held up to the phone's camera. Only an average colour is computed;
// no picture leaves the phone or is kept.
import type { HuntColour, PartColour } from '#shared/protocol.ts';

export function hsv(r: number, g: number, b: number): { h: number; s: number; v: number } {
  const [rr, gg, bb] = [r / 255, g / 255, b / 255];
  const max = Math.max(rr, gg, bb), min = Math.min(rr, gg, bb), d = max - min;
  let h = 0;
  if (d > 0) {
    if (max === rr) h = 60 * (((gg - bb) / d) % 6);
    else if (max === gg) h = 60 * ((bb - rr) / d + 2);
    else h = 60 * ((rr - gg) / d + 4);
  }
  return { h: (h + 360) % 360, s: max === 0 ? 0 : d / max, v: max };
}

// Greys, dark shadows and in-between hues (orange, purple) are not parts.
export function classifyColour(r: number, g: number, b: number): PartColour | null {
  const { h, s, v } = hsv(r, g, b);
  if (s < 0.35 || v < 0.2) return null;
  if (h < 15 || h >= 335) return 'red';
  if (h >= 40 && h < 70) return 'yellow';
  if (h >= 80 && h < 170) return 'green';
  if (h >= 190 && h < 260) return 'blue';
  return null;
}

// The average colour of the middle of a frame, from RGBA pixels.
export function averageColour(pixels: Uint8ClampedArray): [number, number, number] {
  let r = 0, g = 0, b = 0;
  const count = pixels.length / 4;
  for (let i = 0; i < pixels.length; i += 4) { r += pixels[i]; g += pixels[i + 1]; b += pixels[i + 2]; }
  return [r / count, g / count, b / count];
}

// The cockpit's colours to hunt for, read by nearness to a few reference shades of each in CIELAB, which
// spaces colours roughly as eyes see them. Greys are a reference too, so a grey reading is no colour at all.
type Lab = [number, number, number];
function lab(r: number, g: number, b: number): Lab {
  const linear = (c: number) => { const v = c / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  const [lr, lg, lb] = [linear(r), linear(g), linear(b)];
  const x = (lr * 0.4124 + lg * 0.3576 + lb * 0.1805) / 0.95047;
  const y = lr * 0.2126 + lg * 0.7152 + lb * 0.0722;
  const z = (lr * 0.0193 + lg * 0.1192 + lb * 0.9505) / 1.08883;
  const f = (v: number) => (v > 0.008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116);
  return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))];
}
const SHADES: Record<HuntColour | 'grey', [number, number, number][]> = {
  red: [[200, 40, 40], [230, 50, 60], [150, 30, 35]],
  orange: [[240, 130, 30], [255, 160, 70], [210, 100, 30]],
  yellow: [[235, 205, 50], [250, 230, 100], [200, 170, 30]],
  green: [[60, 160, 70], [110, 190, 80], [40, 110, 60], [140, 200, 140]],
  blue: [[50, 100, 210], [40, 70, 160], [100, 160, 230], [30, 50, 110]],
  purple: [[130, 60, 180], [90, 40, 130], [170, 110, 210]],
  pink: [[240, 120, 170], [250, 175, 205], [220, 80, 140]],
  brown: [[120, 75, 40], [150, 100, 60], [90, 55, 35], [175, 130, 90]],
  white: [[240, 240, 240], [215, 215, 205], [255, 250, 235]],
  black: [[20, 20, 20], [45, 45, 50], [35, 30, 30]],
  grey: [[128, 128, 128], [90, 90, 95], [170, 170, 170]],
};
const SHADE_LABS = Object.entries(SHADES).map(([name, list]) => [name, list.map(([r, g, b]) => lab(r, g, b))] as const);

// Every colour from nearest to furthest, with how far it is (0 is the same).
export function nearestColours(r: number, g: number, b: number): { colour: HuntColour | 'grey'; distance: number }[] {
  const [l, a, bb] = lab(r, g, b);
  return SHADE_LABS.map(([name, labs]) => ({
    colour: name as HuntColour | 'grey',
    distance: Math.min(...labs.map(([sl, sa, sb]) => Math.hypot(l - sl, a - sa, bb - sb))),
  })).sort((one, two) => one.distance - two.distance);
}

// The colour to hunt for that the camera sees, if any: the nearest, unless that is grey or nothing is close.
export const HUNT_DISTANCE = 32;
export function huntColour(r: number, g: number, b: number): HuntColour | null {
  const [best] = nearestColours(r, g, b);
  return best.colour !== 'grey' && best.distance <= HUNT_DISTANCE ? best.colour : null;
}

// A colour counts once it has stayed the same for this many readings in a row, so a part waved past does not.
export const STEADY_READINGS = 8;
export function steady<C extends string>(history: (C | null)[]): C | null {
  const recent = history.slice(-STEADY_READINGS);
  if (recent.length < STEADY_READINGS || recent[0] === null) return null;
  return recent.every(colour => colour === recent[0]) ? recent[0] : null;
}
