// Stream Deck key images, drawn as RGB pixels so the server needs no image library.
// Shapes are kept bold and wordless, in the picture-book palette, so children can read them.
import type { FireflyColour, Game, PartColour, Seat } from '../../shared/protocol.ts';

export type Rgb = [number, number, number];
export const PALETTE = {
  night: [24, 30, 52] as Rgb, paper: [247, 242, 231] as Rgb, ink: [38, 33, 29] as Rgb, red: [190, 62, 50] as Rgb,
  green: [94, 150, 70] as Rgb, sky: [120, 160, 200] as Rgb, cloud: [205, 210, 220] as Rgb, owl: [150, 110, 70] as Rgb,
  eye: [250, 214, 90] as Rgb,
};
export const FIREFLY_RGB: Record<FireflyColour, Rgb> = {
  gold: [255, 205, 70], blue: [110, 180, 255], pink: [255, 130, 200], green: [150, 235, 110],
};

export type Icon =
  | { kind: 'start'; again: boolean }
  | { kind: 'stop' }
  | { kind: 'game'; next: Game }
  | { kind: 'swap'; pilot: Seat }
  | { kind: 'horn' }
  | { kind: 'colour'; colour: PartColour }
  | { kind: 'release' }
  | { kind: 'rain'; on: boolean }
  | { kind: 'owl'; awake: boolean }
  | { kind: 'only'; colour: FireflyColour | null }
  // The preflight's light: the world's colour at `level` 1 (soft) to 4 (full).
  | { kind: 'glow'; colour: Rgb; level: number }
  | { kind: 'blank' };

class Canvas {
  readonly pixels: Uint8Array;
  readonly size: number;
  constructor(size: number, background: Rgb) {
    this.size = size;
    this.pixels = new Uint8Array(size * size * 3);
    for (let i = 0; i < size * size; i++) this.pixels.set(background, i * 3);
  }

  private blend(x: number, y: number, colour: Rgb, alpha: number) {
    if (x < 0 || y < 0 || x >= this.size || y >= this.size || alpha <= 0) return;
    const i = (y * this.size + x) * 3;
    for (let c = 0; c < 3; c++) this.pixels[i + c] = Math.round(this.pixels[i + c] * (1 - alpha) + colour[c] * alpha);
  }

  // Coordinates are fractions of the key, so icons scale to any model.
  circle(cx: number, cy: number, r: number, colour: Rgb, alpha = 1) {
    const s = this.size;
    for (let y = Math.floor((cy - r) * s); y <= Math.ceil((cy + r) * s); y++) {
      for (let x = Math.floor((cx - r) * s); x <= Math.ceil((cx + r) * s); x++) {
        const d = Math.hypot(x + 0.5 - cx * s, y + 0.5 - cy * s) - r * s;
        this.blend(x, y, colour, alpha * Math.max(0, Math.min(1, 0.5 - d)));
      }
    }
  }

  glow(cx: number, cy: number, r: number, colour: Rgb) {
    for (let step = 6; step >= 1; step--) this.circle(cx, cy, (r * step) / 2, colour, 0.12);
    this.circle(cx, cy, r * 0.45, colour);
    this.circle(cx, cy, r * 0.2, [255, 255, 240]);
  }

  rect(x0: number, y0: number, x1: number, y1: number, colour: Rgb) {
    const s = this.size;
    for (let y = Math.round(y0 * s); y < Math.round(y1 * s); y++) for (let x = Math.round(x0 * s); x < Math.round(x1 * s); x++) this.blend(x, y, colour, 1);
  }

  // A filled triangle, by testing each pixel centre against its three edges.
  triangle(points: [number, number][], colour: Rgb) {
    const s = this.size;
    const [a, b, c] = points.map(([x, y]) => [x * s, y * s]);
    const edge = (p: number[], q: number[], x: number, y: number) => (q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0]);
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
      const [e1, e2, e3] = [edge(a, b, x + 0.5, y + 0.5), edge(b, c, x + 0.5, y + 0.5), edge(c, a, x + 0.5, y + 0.5)];
      if ((e1 >= 0 && e2 >= 0 && e3 >= 0) || (e1 <= 0 && e2 <= 0 && e3 <= 0)) this.blend(x, y, colour, 1);
    }
  }

  line(x0: number, y0: number, x1: number, y1: number, width: number, colour: Rgb) {
    const steps = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * this.size * 2);
    for (let i = 0; i <= steps; i++) this.circle(x0 + ((x1 - x0) * i) / steps, y0 + ((y1 - y0) * i) / steps, width / 2, colour);
  }
}

export function drawIcon(icon: Icon, size: number): Uint8Array {
  switch (icon.kind) {
    case 'start': {
      const canvas = new Canvas(size, icon.again ? PALETTE.ink : PALETTE.green);
      canvas.triangle([[0.36, 0.25], [0.36, 0.75], [0.76, 0.5]], PALETTE.paper);
      if (icon.again) canvas.circle(0.5, 0.5, 0.42, PALETTE.green, 0.25);
      return canvas.pixels;
    }
    case 'stop': {
      const canvas = new Canvas(size, PALETTE.ink);
      canvas.rect(0.3, 0.3, 0.7, 0.7, PALETTE.red);
      return canvas.pixels;
    }
    case 'game': {
      const canvas = new Canvas(size, icon.next === 'platformer' ? PALETTE.sky : PALETTE.night);
      if (icon.next === 'cockpit') {
        // A little rocket among the stars.
        for (const [x, y] of [[0.2, 0.2], [0.8, 0.3], [0.25, 0.75], [0.85, 0.8]]) canvas.circle(x, y, 0.02, PALETTE.paper);
        canvas.rect(0.42, 0.34, 0.58, 0.7, PALETTE.paper);
        canvas.triangle([[0.42, 0.34], [0.58, 0.34], [0.5, 0.14]], PALETTE.red);
        canvas.triangle([[0.42, 0.56], [0.42, 0.74], [0.32, 0.74]], PALETTE.red);
        canvas.triangle([[0.58, 0.56], [0.58, 0.74], [0.68, 0.74]], PALETTE.red);
        canvas.circle(0.5, 0.46, 0.05, PALETTE.sky);
        canvas.triangle([[0.45, 0.72], [0.55, 0.72], [0.5, 0.88]], PALETTE.eye);
      } else if (icon.next === 'firefly') {
        // A jar with a firefly in it.
        canvas.rect(0.3, 0.32, 0.7, 0.8, [70, 90, 110]);
        canvas.rect(0.34, 0.24, 0.66, 0.32, PALETTE.owl);
        canvas.glow(0.5, 0.56, 0.12, FIREFLY_RGB.gold);
      } else {
        // A red platform with polka dots and a flag.
        canvas.rect(0.15, 0.6, 0.85, 0.72, PALETTE.red);
        for (const x of [0.25, 0.4, 0.55, 0.7]) canvas.circle(x, 0.66, 0.03, PALETTE.paper);
        canvas.line(0.75, 0.6, 0.75, 0.2, 0.04, PALETTE.ink);
        canvas.triangle([[0.75, 0.2], [0.75, 0.38], [0.52, 0.29]], PALETTE.red);
      }
      return canvas.pixels;
    }
    case 'swap': {
      // Two seats; the pilot's has the steering wheel. Arrows say "swap".
      const canvas = new Canvas(size, PALETTE.cloud);
      for (const [x, seat] of [[0.3, 'left'], [0.7, 'right']] as const) {
        const pilot = icon.pilot === seat;
        canvas.rect(x - 0.13, 0.5, x + 0.13, 0.82, pilot ? PALETTE.eye : PALETTE.cloud);
        if (pilot) {
          canvas.circle(x, 0.48, 0.12, PALETTE.ink);
          canvas.circle(x, 0.48, 0.08, PALETTE.eye);
          canvas.line(x - 0.1, 0.48, x + 0.1, 0.48, 0.035, PALETTE.ink);
        }
      }
      canvas.line(0.3, 0.2, 0.7, 0.2, 0.04, PALETTE.ink);
      canvas.triangle([[0.22, 0.2], [0.32, 0.13], [0.32, 0.27]], PALETTE.ink);
      canvas.triangle([[0.78, 0.2], [0.68, 0.13], [0.68, 0.27]], PALETTE.ink);
      return canvas.pixels;
    }
    case 'horn': {
      const canvas = new Canvas(size, PALETTE.red);
      canvas.rect(0.18, 0.42, 0.34, 0.58, PALETTE.eye);
      canvas.triangle([[0.32, 0.5], [0.62, 0.24], [0.62, 0.76]], PALETTE.eye);
      for (const [r, x] of [[0.08, 0.72], [0.14, 0.8]]) {
        canvas.line(x, 0.5 - r, x + 0.04, 0.5, 0.035, PALETTE.paper);
        canvas.line(x + 0.04, 0.5, x, 0.5 + r, 0.035, PALETTE.paper);
      }
      return canvas.pixels;
    }
    case 'colour': {
      // A coloured engine cog to tighten: the same colours as the cockpit's parts.
      const rgb: Record<PartColour, Rgb> = { red: [210, 73, 59], yellow: [242, 197, 61], green: [95, 160, 85], blue: [79, 134, 198] };
      const canvas = new Canvas(size, PALETTE.ink);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        canvas.circle(0.5 + Math.cos(a) * 0.3, 0.5 + Math.sin(a) * 0.3, 0.09, rgb[icon.colour]);
      }
      canvas.circle(0.5, 0.5, 0.3, rgb[icon.colour]);
      canvas.circle(0.5, 0.5, 0.11, PALETTE.paper);
      return canvas.pixels;
    }
    case 'release': {
      const canvas = new Canvas(size, PALETTE.night);
      for (const [x, y, colour] of [[0.3, 0.35, 'gold'], [0.65, 0.3, 'blue'], [0.45, 0.62, 'pink'], [0.72, 0.7, 'green']] as const) {
        canvas.glow(x, y, 0.09, FIREFLY_RGB[colour]);
      }
      return canvas.pixels;
    }
    case 'rain': {
      const canvas = new Canvas(size, icon.on ? [60, 75, 100] : PALETTE.night);
      for (const [x, y, r] of [[0.35, 0.38, 0.14], [0.52, 0.32, 0.17], [0.68, 0.4, 0.12], [0.5, 0.45, 0.13]]) canvas.circle(x, y, r, PALETTE.cloud);
      if (icon.on) for (const x of [0.32, 0.47, 0.62, 0.74]) canvas.line(x, 0.62, x - 0.05, 0.84, 0.045, PALETTE.sky);
      return canvas.pixels;
    }
    case 'owl': {
      const canvas = new Canvas(size, PALETTE.night);
      canvas.circle(0.5, 0.55, 0.36, PALETTE.owl);
      canvas.triangle([[0.2, 0.25], [0.32, 0.38], [0.36, 0.22]], PALETTE.owl);
      canvas.triangle([[0.8, 0.25], [0.68, 0.38], [0.64, 0.22]], PALETTE.owl);
      for (const x of [0.37, 0.63]) {
        if (icon.awake) {
          canvas.circle(x, 0.5, 0.12, PALETTE.eye);
          canvas.circle(x, 0.5, 0.05, PALETTE.ink);
        } else {
          canvas.line(x - 0.1, 0.5, x + 0.1, 0.5, 0.04, PALETTE.ink);
        }
      }
      canvas.triangle([[0.45, 0.62], [0.55, 0.62], [0.5, 0.72]], PALETTE.eye);
      return canvas.pixels;
    }
    case 'only': {
      const canvas = new Canvas(size, PALETTE.night);
      if (icon.colour) {
        canvas.glow(0.5, 0.5, 0.2, FIREFLY_RGB[icon.colour]);
      } else {
        for (const [x, y, colour] of [[0.35, 0.35, 'gold'], [0.65, 0.35, 'blue'], [0.35, 0.65, 'pink'], [0.65, 0.65, 'green']] as const) {
          canvas.circle(x, y, 0.1, FIREFLY_RGB[colour]);
        }
      }
      return canvas.pixels;
    }
    case 'glow': {
      const canvas = new Canvas(size, [0, 0, 0]);
      canvas.circle(0.5, 0.5, 0.48, icon.colour, icon.level / 4);
      canvas.circle(0.5, 0.5, 0.18, [255, 255, 255], icon.level === 4 ? 0.7 : 0);
      return canvas.pixels;
    }
    case 'blank':
      return new Canvas(size, [0, 0, 0]).pixels;
  }
}
