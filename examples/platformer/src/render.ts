import { WIDTH, HEIGHT, PLATFORMS, STARS, GOAL } from './world.js';
import type { World, Rect } from './world.js';

// Children supply the world's visual identity; without their drawings everything stays an outline.
const playerArt = new Image();
playerArt.src = './family-art/player.png';
// Where the drawn body sits within player.png, so the hitbox lines up with the body rather than the raised sign.
const ART_BODY = { left: 0.32, right: 0.81, bottom: 0.96 };

function drawPlayer(ctx: CanvasRenderingContext2D, player: Rect): boolean {
  if (!playerArt.complete || !playerArt.naturalWidth) return false;
  const scale = player.w / ((ART_BODY.right - ART_BODY.left) * playerArt.naturalWidth);
  const width = playerArt.naturalWidth * scale;
  const height = playerArt.naturalHeight * scale;
  const x = player.x - ART_BODY.left * width;
  const y = player.y + player.h - ART_BODY.bottom * height;
  ctx.drawImage(playerArt, x, y, width, height);
  return true;
}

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
    if (drawPlayer(ctx, player)) ctx.fillText(String(slot + 1), player.x + player.w / 2, player.y - 12);
    else {
      ctx.strokeRect(player.x, player.y, player.w, player.h);
      ctx.fillText(String(slot + 1), player.x + player.w / 2, player.y + 30);
    }
  }
  ctx.textAlign = 'left';
}
