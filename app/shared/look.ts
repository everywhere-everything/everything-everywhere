// The art director's look, drawn over a game's finished frame: a wash for the time of day and light,
// gentle weather, and a chapter title card. The game's own picture-book scene stays underneath.
import { INK, PAPER, FONT, noise } from './ink.ts';
import type { Look } from './protocol.ts';

const TITLE_MS = 6000;

// Washes per time of day: `multiply` darkens and colours, `source-over` only tints.
const TIMES: Record<Look['timeOfDay'], { colour: string; mode: GlobalCompositeOperation } | null> = {
  usual: null,
  day: { colour: 'rgba(255, 240, 200, 0.08)', mode: 'source-over' },
  dusk: { colour: 'rgba(255, 170, 120, 0.35)', mode: 'multiply' },
  night: { colour: 'rgba(70, 80, 150, 0.55)', mode: 'multiply' },
  dawn: { colour: 'rgba(255, 200, 210, 0.14)', mode: 'source-over' },
};
const LIGHTS: Record<Look['light'], string | null> = { neutral: null, warm: 'rgba(255, 190, 110, 0.08)', cool: 'rgba(120, 170, 255, 0.08)' };

export class LookLayer {
  private titleFrom = -Infinity;
  // The title last seen, so a card that arrives (or changes) mid-round shows when it arrives, not only at a round's start.
  private lastTitle: string | null = null;

  // Called when a round starts, so the chapter's title card shows.
  roundStarted(time: number): void {
    this.titleFrom = time;
  }

  draw(ctx: CanvasRenderingContext2D, look: Look | undefined, time: number): void {
    if (!look) return;
    if (look.title !== this.lastTitle) {
      this.lastTitle = look.title;
      if (look.title) this.titleFrom = time;
    }
    const { width, height } = ctx.canvas;
    ctx.save();
    for (const wash of [TIMES[look.timeOfDay], LIGHTS[look.light] ? { colour: LIGHTS[look.light]!, mode: 'source-over' as const } : null]) {
      if (!wash) continue;
      ctx.globalCompositeOperation = wash.mode;
      ctx.fillStyle = wash.colour;
      ctx.fillRect(0, 0, width, height);
    }
    ctx.globalCompositeOperation = 'source-over';
    this.weather(ctx, look.weather, time, width, height);
    ctx.restore();
    if (look.title && time - this.titleFrom < TITLE_MS) this.titleCard(ctx, look.title, (time - this.titleFrom) / TITLE_MS, width, height);
  }

  private weather(ctx: CanvasRenderingContext2D, weather: Look['weather'], time: number, width: number, height: number) {
    if (weather === 'mist') {
      for (let i = 0; i < 5; i++) {
        const y = height * (0.25 + noise(i + 1) * 0.6);
        const x = ((noise(i + 2) * width + time * (0.01 + noise(i) * 0.02)) % (width * 1.6)) - width * 0.3;
        const gradient = ctx.createRadialGradient(x, y, 0, x, y, width * 0.35);
        gradient.addColorStop(0, 'rgba(255, 255, 255, 0.16)');
        gradient.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, width, height);
      }
    } else if (weather === 'snow') {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      for (let i = 0; i < 90; i++) {
        const speed = 0.02 + noise(i + 0.3) * 0.03;
        const x = noise(i) * width + Math.sin(time / 900 + i) * 18;
        const y = (noise(i + 0.5) * height + time * speed) % height;
        ctx.beginPath(); ctx.arc(x, y, 1.5 + noise(i + 0.7) * 2.5, 0, Math.PI * 2); ctx.fill();
      }
    } else if (weather === 'stars') {
      for (let i = 0; i < 70; i++) {
        ctx.fillStyle = `rgba(255, 250, 220, ${0.25 + 0.5 * (0.5 + 0.5 * Math.sin(time / 380 + i * 1.7))})`;
        ctx.beginPath(); ctx.arc(noise(i + 4.1) * width, noise(i + 5.2) * height * 0.6, 1 + noise(i + 6.3) * 1.5, 0, Math.PI * 2); ctx.fill();
      }
    } else if (weather === 'drizzle') {
      ctx.strokeStyle = 'rgba(210, 225, 255, 0.35)';
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 120; i++) {
        const x = (noise(i) * width + time * 0.05) % width;
        const y = (noise(i + 0.5) * height + time * (0.4 + noise(i + 0.9) * 0.3)) % height;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 6, y + 16); ctx.stroke();
      }
    }
  }

  // A paper cloud with the chapter's name, fading in and out.
  private titleCard(ctx: CanvasRenderingContext2D, title: string, progress: number, width: number, height: number) {
    const alpha = Math.min(1, progress * 6, (1 - progress) * 4);
    ctx.save();
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.translate(width / 2, height * 0.32);
    ctx.font = `bold 52px ${FONT}`;
    const w = Math.min(width * 0.8, ctx.measureText(title).width + 120);
    ctx.fillStyle = PAPER;
    ctx.beginPath(); ctx.ellipse(0, 0, w / 2, 70, 0, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
    ctx.fillStyle = INK; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(title, 0, 2, w - 60);
    ctx.restore();
  }
}
