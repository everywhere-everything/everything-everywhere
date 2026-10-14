import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cardCode, createCardReader, type Frame } from '../anchor-cards.ts';
import { CARD_COUNT, centre, side } from '../card-geometry.ts';

const WIDTH = 640;
const HEIGHT = 480;

// A grainy grey frame with some flat squares in it, as a room might have.
function room(): Frame {
  const data = new Uint8ClampedArray(WIDTH * HEIGHT * 4);
  let seed = 1;
  for (let i = 0; i < WIDTH * HEIGHT; i++) {
    seed = (seed * 16807) % 2147483647;
    const grain = (seed % 40) - 20;
    data.set([120 + grain, 110 + grain, 100 + grain, 255], i * 4);
  }
  for (const [x0, y0, size, shade] of [[40, 40, 80, 20], [500, 300, 60, 230], [200, 350, 70, 10]]) {
    for (let y = y0; y < y0 + size; y++) for (let x = x0; x < x0 + size; x++) data.set([shade, shade, shade, 255], (y * WIDTH + x) * 4);
  }
  return { width: WIDTH, height: HEIGHT, data };
}

// Draws a card: a white margin, a black ring and the code, `size` pixels across, turned by `angle` about its middle.
function drawCard(frame: Frame, card: number, middle: { x: number; y: number }, size: number, angle: number, flip: number[] = []) {
  const code = cardCode(card);
  flip.forEach(cell => { code[Math.floor(cell / 6)][cell % 6] = !code[Math.floor(cell / 6)][cell % 6]; });
  const cells = 10;
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      const dx = x - middle.x;
      const dy = y - middle.y;
      const u = ((Math.cos(angle) * dx + Math.sin(angle) * dy) / size) * cells + cells / 2;
      const v = ((-Math.sin(angle) * dx + Math.cos(angle) * dy) / size) * cells + cells / 2;
      if (u < 0 || v < 0 || u >= cells || v >= cells) continue;
      const [column, row] = [Math.floor(u), Math.floor(v)];
      const margin = column === 0 || row === 0 || column === cells - 1 || row === cells - 1;
      const ring = column === 1 || row === 1 || column === cells - 2 || row === cells - 2;
      const white = margin || (!ring && code[row - 2][column - 2]);
      const shade = white ? 235 : 20;
      frame.data.set([shade, shade, shade, 255], (y * WIDTH + x) * 4);
    }
  }
}

// A camera never shows a sharp edge: each pixel takes the mean of its neighbours.
function soften(frame: Frame): Frame {
  const sharp = frame.data.slice();
  for (let y = 1; y < HEIGHT - 1; y++) {
    for (let x = 1; x < WIDTH - 1; x++) {
      for (let channel = 0; channel < 3; channel++) {
        let sum = 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) sum += sharp[((y + dy) * WIDTH + x + dx) * 4 + channel];
        frame.data[(y * WIDTH + x) * 4 + channel] = sum / 9;
      }
    }
  }
  return frame;
}

test('reads a card in the picture, turned, with its corners from its top left as printed', () => {
  const frame = room();
  drawCard(frame, 7, { x: 380, y: 220 }, 120, Math.PI / 2);
  const read = createCardReader();

  const seen = read(soften(frame));

  assert.deepEqual(seen.map(card => card.card), [7]);
  assert.ok(Math.abs(centre(seen[0]).x - 380) < 4 && Math.abs(centre(seen[0]).y - 220) < 4);
  assert.ok(Math.abs(side(seen[0]) - 96) < 8, `side ${side(seen[0])}`);
  // Turned a quarter clockwise, the printed top left is at the top right.
  assert.ok(seen[0].corners[0].x > 380 && seen[0].corners[0].y < 220, JSON.stringify(seen[0].corners[0]));
});

test('reads two cards at once', () => {
  const frame = room();
  drawCard(frame, 1, { x: 150, y: 220 }, 70, 0.3);
  drawCard(frame, CARD_COUNT, { x: 450, y: 150 }, 90, -0.2);
  const read = createCardReader();

  const seen = read(soften(frame));

  assert.deepEqual(seen.map(card => card.card).sort((a, b) => a - b), [1, CARD_COUNT]);
});

test('finds nothing in a room with no cards', () => {
  const read = createCardReader();

  const seen = read(soften(room()));

  assert.deepEqual(seen, []);
});

test('reads a card with two cells misread, and not one with five', () => {
  const twoWrong = room();
  drawCard(twoWrong, 3, { x: 320, y: 240 }, 120, 0, [0, 14]);
  const fiveWrong = room();
  drawCard(fiveWrong, 3, { x: 320, y: 240 }, 120, 0, [0, 7, 14, 21, 28]);
  const read = createCardReader();

  const seenTwo = read(soften(twoWrong));
  const seenFive = read(soften(fiveWrong));

  assert.deepEqual(seenTwo.map(card => card.card), [3]);
  assert.deepEqual(seenFive, []);
});

test('there is a code for every card and none past the last', () => {
  const codes = Array.from({ length: CARD_COUNT }, (_, i) => JSON.stringify(cardCode(i + 1)));

  assert.equal(new Set(codes).size, CARD_COUNT);
  assert.throws(() => cardCode(CARD_COUNT + 1), RangeError);
});
