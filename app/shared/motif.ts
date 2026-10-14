// A world's motif: small things drifting through its sky (stars, leaves, bubbles…), drawn in the world's own
// colours. Pages draw it behind their header; the TV can draw it too. Positions are a pure function of time,
// so it needs no state and looks the same on every screen.
import { noise } from './ink.ts';

export const MOTIFS = ['stars', 'leaves', 'bubbles', 'embers', 'confetti', 'snow'] as const;
export type Motif = typeof MOTIFS[number];

const COUNT: Record<Motif, number> = { stars: 70, leaves: 18, bubbles: 22, embers: 40, confetti: 34, snow: 50 };

// `colours` are the world's ink and accent; `time` in milliseconds (0 keeps everything still).
export function drawMotif(ctx: CanvasRenderingContext2D, motif: Motif, colours: { ink: string; accent: string }, time: number, width: number, height: number): void {
  const area = (width * height) / (1400 * 110);
  const count = Math.round(COUNT[motif] * Math.min(3, Math.max(0.4, area)));
  ctx.save();
  for (let i = 0; i < count; i++) {
    const a = noise(i + 0.11), b = noise(i + 0.37), c = noise(i + 0.73);
    const colour = c < 0.5 ? colours.accent : colours.ink;
    switch (motif) {
      case 'stars': {
        const x = a * width, y = b * height;
        const twinkle = 0.5 + 0.5 * Math.sin(time / (700 + c * 900) + i * 1.9);
        ctx.globalAlpha = 0.25 + 0.6 * twinkle;
        ctx.fillStyle = colour;
        const r = 0.7 + c * 1.6;
        if (c > 0.9) sparkle(ctx, x, y, r * 3.2 * (0.7 + 0.3 * twinkle));
        else { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
        break;
      }
      case 'leaves': {
        const fall = (b * height + time * (0.006 + c * 0.008)) % (height + 30) - 15;
        const x = (a * width + Math.sin(time / 1600 + i) * 24) % width;
        ctx.globalAlpha = 0.55;
        ctx.fillStyle = colour;
        ctx.save();
        ctx.translate(x, fall);
        ctx.rotate(Math.sin(time / 900 + i * 2) * 0.9);
        ctx.beginPath(); ctx.ellipse(0, 0, 3 + c * 4, 1.6 + c * 1.8, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        break;
      }
      case 'bubbles': {
        const rise = height + 20 - ((b * (height + 40) + time * (0.008 + c * 0.01)) % (height + 40));
        const x = a * width + Math.sin(time / 1100 + i) * 8;
        ctx.globalAlpha = 0.45;
        ctx.strokeStyle = colour;
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(x, rise, 2.5 + c * 6, 0, Math.PI * 2); ctx.stroke();
        break;
      }
      case 'embers': {
        const rise = height + 10 - ((b * (height + 20) + time * (0.012 + c * 0.014)) % (height + 20));
        const x = a * width + Math.sin(time / 700 + i * 3) * 10;
        ctx.globalAlpha = (0.35 + 0.5 * noise(i + Math.floor(time / 120) * 0.01)) * Math.min(1, rise / height + 0.3);
        ctx.fillStyle = colours.accent;
        ctx.beginPath(); ctx.arc(x, rise, 0.8 + c * 1.8, 0, Math.PI * 2); ctx.fill();
        break;
      }
      case 'confetti': {
        const fall = (b * height + time * (0.01 + c * 0.012)) % (height + 20) - 10;
        const x = (a * width + Math.sin(time / 800 + i) * 14) % width;
        ctx.globalAlpha = 0.6;
        ctx.fillStyle = colour;
        ctx.save();
        ctx.translate(x, fall);
        ctx.rotate(time / (500 + c * 700) + i);
        ctx.fillRect(-3, -1.5, 6, 3);
        ctx.restore();
        break;
      }
      case 'snow': {
        const fall = (b * height + time * (0.006 + c * 0.006)) % (height + 10) - 5;
        const x = (a * width + Math.sin(time / 1300 + i) * 12) % width;
        ctx.globalAlpha = 0.5 + c * 0.3;
        ctx.fillStyle = colours.ink;
        ctx.beginPath(); ctx.arc(x, fall, 0.8 + c * 2, 0, Math.PI * 2); ctx.fill();
        break;
      }
    }
  }
  ctx.restore();
}

// A four-pointed glint for the brightest stars.
function sparkle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.quadraticCurveTo(x, y, x, y + r);
  ctx.quadraticCurveTo(x, y, x - r, y);
  ctx.quadraticCurveTo(x, y, x, y - r);
  ctx.fill();
}
