// Picture-book drawing helpers shared by the TV games: wobbly ink lines and translucent washes.
export const INK = '#1d1a24';
export const PAPER = '#f7f2e7';
export const FONT = '"URW Gothic", "Century Gothic", "Avenir Next", sans-serif';

// Deterministic noise, so lines wobble the same way every frame and nothing shimmers.
export function noise(seed: number): number {
  const x = Math.sin(seed * 12.9898) * 43758.5453;
  return x - Math.floor(x);
}

export function inkPath(ctx: CanvasRenderingContext2D, points: [number, number][], seed: number, width = 2.5, close = false) {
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

export function circlePoints(cx: number, cy: number, r: number, steps = 28): [number, number][] {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const a = (i / steps) * Math.PI * 2;
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
  });
}

export function wash(ctx: CanvasRenderingContext2D, colour: string, alpha: number, draw: () => void) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = colour;
  draw();
  ctx.restore();
}
