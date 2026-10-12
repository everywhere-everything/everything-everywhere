// Recognises the colour of a part held up to the phone's camera. Only an average colour is computed;
// no picture leaves the phone or is kept.
import type { PartColour } from '../../shared/protocol.ts';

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

// A colour counts once it has stayed the same for this many readings in a row, so a part waved past does not.
export const STEADY_READINGS = 8;
export function steady(history: (PartColour | null)[]): PartColour | null {
  const recent = history.slice(-STEADY_READINGS);
  if (recent.length < STEADY_READINGS || recent[0] === null) return null;
  return recent.every(colour => colour === recent[0]) ? recent[0] : null;
}
