import { WIDTH, HEIGHT, PLATFORMS, STARS, GOAL } from './world.js';
import type { World } from './world.js';
const COLORS = ['#cd6942', '#4c788f', '#b9923d', '#83648e'];

function pill(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, color: string) {
  ctx.fillStyle = color; ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill();
}
function star(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5;
    const r = i % 2 ? radius * 0.48 : radius;
    if (i === 0) ctx.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    else ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  ctx.closePath(); ctx.fill();
}
export function render(ctx: CanvasRenderingContext2D, world: World, motion: number): void {
  ctx.clearRect(0, 0, WIDTH, HEIGHT);
  const sky = ctx.createLinearGradient(0, 0, 0, HEIGHT);
  sky.addColorStop(0, '#b6d5cb'); sky.addColorStop(1, '#e9edce');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.fillStyle = '#f8efd3'; ctx.beginPath(); ctx.arc(1060, 150, 67, 0, Math.PI * 2); ctx.fill();
  for (const [x, y, scale] of [[125, 140, 1], [500, 98, 0.7], [780, 190, 0.9]]) {
    pill(ctx, x, y, 112 * scale, 28 * scale, 20, '#f8f7e476');
    pill(ctx, x + 25 * scale, y - 22 * scale, 50 * scale, 50 * scale, 30, '#f8f7e476');
  }
  ctx.fillStyle = '#99ba95'; ctx.beginPath(); ctx.moveTo(0, 650);
  ctx.bezierCurveTo(100, 300, 250, 270, 440, 620);
  ctx.bezierCurveTo(650, 260, 850, 280, 1020, 620);
  ctx.bezierCurveTo(1140, 330, 1240, 340, 1280, 510); ctx.lineTo(1280, HEIGHT); ctx.lineTo(0, HEIGHT); ctx.fill();
  ctx.fillStyle = '#7e9f7e'; ctx.beginPath(); ctx.moveTo(0, 650);
  ctx.bezierCurveTo(200, 460, 330, 480, 510, 680); ctx.bezierCurveTo(820, 470, 950, 510, 1280, 640);
  ctx.lineTo(1280, HEIGHT); ctx.lineTo(0, HEIGHT); ctx.fill();
  for (const p of PLATFORMS) {
    pill(ctx, p.x, p.y, p.w, p.h, p.h > 30 ? 8 : 6, '#cfad7d');
    pill(ctx, p.x, p.y, p.w, 10, 5, '#506d47');
    ctx.fillStyle = '#af8e6150';
    for (let x = p.x + 18; x < p.x + p.w - 10; x += 32) ctx.fillRect(x, p.y + 18, 7, 4);
  }
  ctx.strokeStyle = '#4d6547'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(GOAL.x + 12, 620); ctx.lineTo(GOAL.x + 12, 462); ctx.stroke();
  ctx.fillStyle = '#f7f1dc'; ctx.beginPath(); ctx.moveTo(GOAL.x + 15, 466); ctx.lineTo(GOAL.x + 75, 483); ctx.lineTo(GOAL.x + 15, 505); ctx.fill();
  ctx.fillStyle = '#ce7945'; star(ctx, GOAL.x + 35, 483, 8);
  for (const [i, s] of STARS.entries()) {
    if (world.collected.includes(i)) continue;
    const y = s.y + Math.sin(motion * 2 + i) * 3;
    ctx.fillStyle = '#f9e6a342'; ctx.beginPath(); ctx.arc(s.x, y, 25, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff0ba'; star(ctx, s.x, y, 15);
  }
  for (const [slot, id] of world.active.entries()) {
    const p = world.players[id];
    if (!p) continue;
    const bob = p.grounded && Math.abs(p.vx) > 10 ? Math.sin(world.tick * 0.3) * 1.5 : 0;
    ctx.fillStyle = '#263d3130'; ctx.beginPath(); ctx.ellipse(p.x + p.w / 2, p.y + p.h + 3, 18, 4, 0, 0, Math.PI * 2); ctx.fill();
    pill(ctx, p.x - 2, p.y + bob, p.w + 4, p.h - 2, 12, COLORS[slot % COLORS.length]);
    pill(ctx, p.x + 5, p.y + 8 + bob, p.w - 10, 18, 7, '#f5e5c4');
    const direction = Math.sign(p.vx) * 2;
    pill(ctx, p.x + 9 + direction, p.y + 14 + bob, 3, 5, 2, '#263d31');
    pill(ctx, p.x + 18 + direction, p.y + 14 + bob, 3, 5, 2, '#263d31');
    pill(ctx, p.x + 1, p.y + 38, 10, 7, 3, '#344838');
    pill(ctx, p.x + 19, p.y + 38, 10, 7, 3, '#344838');
    ctx.fillStyle = '#344838'; ctx.font = 'bold 11px system-ui'; ctx.textAlign = 'center'; ctx.fillText(`${slot + 1}`, p.x + 15, p.y - 12);
  }
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f8f4df'; ctx.font = 'bold 13px system-ui';
  ctx.fillText('THE MEADOW PATH', 32, 682);
  ctx.fillStyle = '#e9e7c9'; ctx.font = '12px system-ui'; ctx.fillText('Little steps. Big adventures.', 1045, 682);
}
