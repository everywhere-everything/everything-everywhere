// The virtual eggs, drawn only on the TV: on their cards in the live picture, and in the list of what to find.
import type { Egg } from '#games/madscan/madscan.ts';
import type { SeenCard } from '#shared/card-geometry.ts';

type Look = { shell: string; shade: string; mark: string };
const LOOKS: Record<Egg, Look> = {
  golden: { shell: '#f6c945', shade: '#c98a12', mark: '#fff4c2' },
  striped: { shell: '#f38bb5', shade: '#c2507f', mark: '#fff6fa' },
  spotted: { shell: '#6fb6f2', shade: '#2f76b8', mark: '#f4fbff' },
  starry: { shell: '#2b3474', shade: '#141a44', mark: '#ffd84a' },
  rainbow: { shell: '#ffffff', shade: '#b9b4c9', mark: '#ffffff' },
  silver: { shell: '#d9dde3', shade: '#8a929e', mark: '#ffffff' },
};
const RAINBOW = ['#e8473f', '#f39c32', '#f4d03f', '#58b368', '#4a8fe0', '#8e5bd1'];

// An egg standing upright, drawn into the box (0, 0)–(1, 1) of whatever transform the caller set.
export function drawEgg(ctx: CanvasRenderingContext2D, egg: Egg) {
  const look = LOOKS[egg];
  ctx.save();
  ctx.beginPath();
  // Wider below than above, like an egg.
  ctx.moveTo(0.5, 0.04);
  ctx.bezierCurveTo(0.82, 0.04, 0.95, 0.5, 0.92, 0.66);
  ctx.bezierCurveTo(0.88, 0.9, 0.7, 0.98, 0.5, 0.98);
  ctx.bezierCurveTo(0.3, 0.98, 0.12, 0.9, 0.08, 0.66);
  ctx.bezierCurveTo(0.05, 0.5, 0.18, 0.04, 0.5, 0.04);
  ctx.closePath();
  const fill = ctx.createLinearGradient(0.2, 0.1, 0.85, 0.95);
  fill.addColorStop(0, look.shell);
  fill.addColorStop(1, look.shade);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.clip();
  ctx.fillStyle = look.mark;
  if (egg === 'striped') {
    for (const y of [0.35, 0.6, 0.82]) ctx.fillRect(0, y, 1, 0.07);
  } else if (egg === 'spotted') {
    for (const [x, y, r] of [[0.35, 0.3, 0.07], [0.65, 0.45, 0.09], [0.32, 0.65, 0.08], [0.7, 0.78, 0.06], [0.5, 0.88, 0.05]]) {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (egg === 'starry') {
    for (const [x, y, r] of [[0.35, 0.35, 0.08], [0.66, 0.55, 0.1], [0.4, 0.78, 0.07]]) star(ctx, x, y, r);
  } else if (egg === 'rainbow') {
    RAINBOW.forEach((colour, i) => {
      ctx.fillStyle = colour;
      ctx.fillRect(0, 0.2 + i * 0.13, 1, 0.13);
    });
  }
  // A shine at the top left.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.beginPath();
  ctx.ellipse(0.36, 0.26, 0.07, 0.12, -0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.lineWidth = 0.025;
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.stroke();
}

function star(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const reach = i % 2 ? r * 0.45 : r;
    ctx.lineTo(x + Math.cos(angle) * reach, y + Math.sin(angle) * reach);
  }
  ctx.closePath();
  ctx.fill();
}

// The egg on its card in the picture: the card's own sides give the egg its tilt and size, so it seems to sit on the
// card in the room. `scale` maps the picture's pixels, where the card was read, to the overlay's.
export function drawEggOnCard(ctx: CanvasRenderingContext2D, egg: Egg, card: SeenCard, scale: number) {
  const [topLeft, topRight, , bottomLeft] = card.corners.map(({ x, y }) => ({ x: x * scale, y: y * scale }));
  ctx.save();
  // From the card's top left: across its top edge, and down its left edge.
  ctx.transform(topRight.x - topLeft.x, topRight.y - topLeft.y, bottomLeft.x - topLeft.x, bottomLeft.y - topLeft.y, topLeft.x, topLeft.y);
  // A soft shadow on the card, then the egg standing a little larger than the card's code.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.ellipse(0.5, 0.86, 0.36, 0.1, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.translate(-0.05, -0.25);
  ctx.scale(1.1, 1.15);
  drawEgg(ctx, egg);
  ctx.restore();
}

// A burst of sparkles where an egg was found, `progress` from 0 to 1.
export function drawSparkle(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, progress: number) {
  ctx.save();
  ctx.globalAlpha = 1 - progress;
  ctx.fillStyle = '#ffe680';
  for (let i = 0; i < 10; i++) {
    const angle = (i / 10) * Math.PI * 2;
    star(ctx, x + Math.cos(angle) * size * progress, y + Math.sin(angle) * size * progress, size * 0.12 * (1 - progress * 0.5));
  }
  ctx.restore();
}
