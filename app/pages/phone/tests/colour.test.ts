import test from 'node:test';
import assert from 'node:assert/strict';
import { averageColour, classifyColour, huntColour, nearestColours, steady, STEADY_READINGS } from '../src/colour.ts';

test('clear colours are recognised as parts', () => {
  const samples: [number, number, number][] = [[200, 40, 40], [230, 200, 40], [60, 170, 70], [50, 100, 210]];

  const colours = samples.map(([r, g, b]) => classifyColour(r, g, b));

  assert.deepEqual(colours, ['red', 'yellow', 'green', 'blue']);
});

test('grey, dark, orange and purple are not parts', () => {
  const samples: [number, number, number][] = [[128, 128, 128], [30, 10, 10], [240, 130, 30], [150, 60, 200]];

  const colours = samples.map(([r, g, b]) => classifyColour(r, g, b));

  assert.deepEqual(colours, [null, null, null, null]);
});

test('the average colour comes from RGBA pixels', () => {
  const pixels = new Uint8ClampedArray([255, 0, 0, 255, 0, 0, 255, 255]);

  const average = averageColour(pixels);

  assert.deepEqual(average, [127.5, 0, 127.5]);
});

test('a colour counts only once it holds steady', () => {
  const wobbly = [...Array(STEADY_READINGS - 1).fill('blue'), 'green'];
  const held = Array(STEADY_READINGS).fill('blue');

  assert.equal(steady(wobbly), null);
  assert.equal(steady(held), 'blue');
  assert.equal(steady(held.slice(1)), null);
});

test('the ten colours to hunt for are told apart', () => {
  const samples: [number, number, number][] = [
    [205, 45, 45], [235, 205, 60], [70, 165, 75], [55, 105, 205], [240, 135, 35],
    [125, 60, 175], [240, 130, 175], [125, 80, 45], [238, 236, 232], [25, 25, 28],
  ];

  const colours = samples.map(([r, g, b]) => huntColour(r, g, b));

  assert.deepEqual(colours, ['red', 'yellow', 'green', 'blue', 'orange', 'purple', 'pink', 'brown', 'white', 'black']);
});

test('grey is no colour, and the nearest colours come in order', () => {
  const grey = huntColour(128, 128, 130);
  const nearest = nearestColours(240, 120, 40).slice(0, 3).map(item => item.colour);

  assert.equal(grey, null);
  assert.equal(nearest[0], 'orange');
  assert.ok(nearest.includes('red') || nearest.includes('yellow') || nearest.includes('brown'));
});
