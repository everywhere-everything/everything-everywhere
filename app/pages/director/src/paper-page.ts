// Pages for the family's printer, drawn in the browser so they use the page's fonts, and sent to the Pi as a PNG.
import { PAGE } from '#shared/paper.ts';
import type { World } from '#shared/worlds.ts';
import type { PageLayout } from '#shared/lab.ts';
import { CODE_CELLS, cardCode } from '#shared/anchor-cards.ts';

const FONT = '"URW Gothic", "Century Gothic", "Avenir Next", sans-serif';
const INK = '#1d1a24';
// The games' four colours on paper.
const PART_INKS = ['#d6403a', '#f0be32', '#50a55f', '#466ed2'];

function blankPage(): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; mm: number } {
  const canvas = document.createElement('canvas');
  canvas.width = PAGE.width;
  canvas.height = PAGE.height;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, PAGE.width, PAGE.height);
  return { canvas, ctx, mm: PAGE.dpi / 25.4 };
}

// A square ring around a dot in each corner, 15 mm in from each edge, which a scan can find to line the page up.
function cornerMarks(ctx: CanvasRenderingContext2D, mm: number) {
  for (const [x, y] of [[15, 15], [195, 15], [15, 282], [195, 282]]) {
    ctx.fillStyle = '#000000';
    ctx.fillRect(x * mm - 6 * mm, y * mm - 6 * mm, 12 * mm, 12 * mm);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x * mm - 4 * mm, y * mm - 4 * mm, 8 * mm, 8 * mm);
    ctx.fillStyle = '#000000';
    ctx.fillRect(x * mm - 2 * mm, y * mm - 2 * mm, 4 * mm, 4 * mm);
  }
}

// The lab's page layouts: the test page, a sheet to draw on, a sheet of cards to cut out, and Madscan's first two
// anchor cards. `title` is the room's name after the family, at the top of the test page.
export function drawPage(layout: PageLayout, world: World, title = 'Machine Room'): HTMLCanvasElement {
  if (layout === 'test') return drawTestPage(world, title);
  if (layout === 'anchor-cards') return drawAnchorCards([1, 2]);
  return layout === 'drawing' ? drawDrawingSheet(world) : drawCardSheet(world);
}

// Madscan's anchor cards, two to a page, as large as the page allows so the TV can read them from further away.
// Each is the code in a black ring on a white edge, inside a border to cut along and colour in.
export function drawAnchorCards(cards: [number] | [number, number]): HTMLCanvasElement {
  const { canvas, ctx, mm } = blankPage();
  // Whole pixels, so neighbouring cells meet without a seam.
  const cell = Math.round(11 * mm);
  const square = (CODE_CELLS + 4) * cell;
  cards.forEach((card, i) => {
    const top = i * (PAGE.height / 2);
    const [left, y] = [Math.round((PAGE.width - square) / 2), Math.round(top + 10 * mm)];
    ctx.setLineDash([2 * mm, 2 * mm]);
    ctx.strokeStyle = '#999999';
    ctx.lineWidth = 0.4 * mm;
    ctx.strokeRect(left - 12 * mm, top + 4 * mm, square + 24 * mm, PAGE.height / 2 - 8 * mm);
    ctx.setLineDash([]);
    ctx.fillStyle = '#000000';
    ctx.fillRect(left + cell, y + cell, square - 2 * cell, square - 2 * cell);
    ctx.fillStyle = '#ffffff';
    cardCode(card).forEach((row, r) => row.forEach((white, c) => {
      if (white) ctx.fillRect(left + (c + 2) * cell, y + (r + 2) * cell, cell, cell);
    }));
    ctx.fillStyle = INK;
    ctx.textAlign = 'center';
    ctx.font = `bold ${7 * mm}px ${FONT}`;
    ctx.fillText(`Madscan card ${card}`, PAGE.width / 2, y + square + 9 * mm);
    ctx.font = `${3.5 * mm}px ${FONT}`;
    ctx.fillText('Colour the border, never the white edge or the code.', PAGE.width / 2, y + square + 15 * mm);
    ctx.fillText('Hang it flat, where it can be seen.', PAGE.width / 2, y + square + 20 * mm);
  });
  return canvas;
}

// A frame to draw in, with the world's name at the top, and corner marks so a scan can be lined up.
export function drawDrawingSheet(world: World): HTMLCanvasElement {
  const { canvas, ctx, mm } = blankPage();
  cornerMarks(ctx, mm);
  ctx.fillStyle = INK;
  ctx.textAlign = 'center';
  ctx.font = `bold ${9 * mm}px ${FONT}`;
  ctx.fillText(world.name, PAGE.width / 2, 36 * mm);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.8 * mm;
  ctx.setLineDash([4 * mm, 2 * mm]);
  ctx.strokeRect(25 * mm, 48 * mm, 160 * mm, 210 * mm);
  ctx.setLineDash([]);
  ctx.font = `${5 * mm}px ${FONT}`;
  ctx.fillText('Draw inside the frame', PAGE.width / 2, 268 * mm);
  return canvas;
}

// Eight cards to cut out, each with one of the games' colours and room for a word or a picture.
export function drawCardSheet(world: World): HTMLCanvasElement {
  const { canvas, ctx, mm } = blankPage();
  const [w, h, left, top] = [85 * mm, 55 * mm, 20 * mm, 25 * mm];
  for (let i = 0; i < 8; i++) {
    const x = left + (i % 2) * (w + 5 * mm);
    const y = top + Math.floor(i / 2) * (h + 8 * mm);
    ctx.setLineDash([2 * mm, 2 * mm]);
    ctx.strokeStyle = '#999999';
    ctx.lineWidth = 0.4 * mm;
    ctx.strokeRect(x, y, w, h);
    ctx.setLineDash([]);
    ctx.fillStyle = PART_INKS[i % 4];
    ctx.fillRect(x + 4 * mm, y + 4 * mm, 12 * mm, h - 8 * mm);
    ctx.fillStyle = INK;
    ctx.textAlign = 'left';
    ctx.font = `${4 * mm}px ${FONT}`;
    ctx.fillText(world.name, x + 20 * mm, y + 10 * mm);
  }
  return canvas;
}

// The test page: the world's name and colours, the four colours the games use, and the corner marks that drawing
// sheets will carry so a scan can be lined up again.
export function drawTestPage(world: World, title = 'Machine Room'): HTMLCanvasElement {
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
  ctx.fillText(title, PAGE.width / 2, 60 * mm);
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
  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'));
  if (!blob) return 'The page could not be drawn.';
  const response = await fetch(`/paper/print?${new URLSearchParams({ name })}`, { method: 'POST', body: blob, headers: { 'Content-Type': 'image/png' } });
  return response.ok ? 'Sent to the printer.' : await response.text();
}
