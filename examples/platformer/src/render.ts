import { WIDTH, HEIGHT, PLATFORMS, STARS, GOAL } from './world.js';
import type { World } from './world.js';

// Deliberately unstyled: children will supply the world's visual identity.
export function render(ctx: CanvasRenderingContext2D, world: World): void {
  ctx.fillStyle = 'black';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.fillStyle = 'white';
  for (const platform of PLATFORMS) ctx.fillRect(platform.x, platform.y, platform.w, platform.h);
  ctx.strokeStyle = 'white';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(GOAL.x + 12, 620); ctx.lineTo(GOAL.x + 12, 462);
  ctx.lineTo(GOAL.x + 65, 483); ctx.lineTo(GOAL.x + 12, 505);
  ctx.stroke();
  for (const [i, item] of STARS.entries()) {
    if (world.collected.includes(i)) continue;
    ctx.beginPath();
    ctx.moveTo(item.x, item.y - 12); ctx.lineTo(item.x + 12, item.y);
    ctx.lineTo(item.x, item.y + 12); ctx.lineTo(item.x - 12, item.y);
    ctx.closePath(); ctx.stroke();
  }
  ctx.font = '24px sans-serif';
  ctx.textAlign = 'center';
  for (const [slot, id] of world.active.entries()) {
    const player = world.players[id];
    if (!player) continue;
    ctx.strokeRect(player.x, player.y, player.w, player.h);
    ctx.fillText(String(slot + 1), player.x + player.w / 2, player.y + 30);
  }
  ctx.textAlign = 'left';
}
