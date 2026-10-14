// Pages for the family's printer, drawn in the browser so they use the page's fonts, and sent to the Pi as a JPEG.
import { PAGE } from '#shared/paper.ts';
import type { World } from '#shared/worlds.ts';

// The test page: the world's name and colours, the four colours the games use, and the corner marks that drawing
// sheets will carry so a scan can be lined up again.
export function drawTestPage(world: World): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = PAGE.width;
  canvas.height = PAGE.height;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, PAGE.width, PAGE.height);
  const mm = PAGE.dpi / 25.4;
  // Corner marks, 15 mm in from each edge, inside every printer's margins.
  for (const [x, y] of [[15, 15], [195, 15], [15, 282], [195, 282]]) {
    // A square ring around a dot, which a scan can find in any corner.
    ctx.fillStyle = '#000000';
    ctx.fillRect(x * mm - 6 * mm, y * mm - 6 * mm, 12 * mm, 12 * mm);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x * mm - 4 * mm, y * mm - 4 * mm, 8 * mm, 8 * mm);
    ctx.fillStyle = '#000000';
    ctx.fillRect(x * mm - 2 * mm, y * mm - 2 * mm, 4 * mm, 4 * mm);
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = '#1d1a24';
  ctx.font = `bold ${16 * mm}px "URW Gothic", "Century Gothic", "Avenir Next", sans-serif`;
  ctx.fillText('Machine Room', PAGE.width / 2, 60 * mm);
  ctx.font = `${7 * mm}px "URW Gothic", "Century Gothic", "Avenir Next", sans-serif`;
  ctx.fillText('The Pi can print.', PAGE.width / 2, 78 * mm);
  ctx.fillText(world.name, PAGE.width / 2, 90 * mm);
  // The world's palette, then the games' four colours.
  const swatches = [world.palette.sky, world.palette.accent, world.palette.ink, world.palette.paper, '#d6403a', '#f0be32', '#50a55f', '#466ed2'];
  const size = 20 * mm, gap = 4 * mm, left = (PAGE.width - (4 * size + 3 * gap)) / 2;
  for (const [i, colour] of swatches.entries()) {
    ctx.fillStyle = colour;
    ctx.fillRect(left + (i % 4) * (size + gap), 110 * mm + Math.floor(i / 4) * (size + gap), size, size);
    ctx.strokeStyle = '#1d1a24';
    ctx.lineWidth = 0.5 * mm;
    ctx.strokeRect(left + (i % 4) * (size + gap), 110 * mm + Math.floor(i / 4) * (size + gap), size, size);
  }
  ctx.fillStyle = '#1d1a24';
  ctx.font = `${5 * mm}px "URW Gothic", "Century Gothic", "Avenir Next", sans-serif`;
  ctx.fillText('The squares in the corners will line up drawing sheets when they are scanned.', PAGE.width / 2, 175 * mm);
  ctx.fillText('Put this page on the scanner and press "Scan a page" to try the scanner.', PAGE.width / 2, 185 * mm);
  return canvas;
}

// Sends a drawn page to the Pi's printer. The answer is the printer's, in words.
export async function printPage(canvas: HTMLCanvasElement, name: string): Promise<string> {
  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.9));
  if (!blob) return 'The page could not be drawn.';
  const response = await fetch(`/paper/print?${new URLSearchParams({ name })}`, { method: 'POST', body: blob, headers: { 'Content-Type': 'image/jpeg' } });
  return response.ok ? 'Sent to the printer.' : await response.text();
}
