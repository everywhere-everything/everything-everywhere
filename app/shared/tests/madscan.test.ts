import { test } from 'node:test';
import assert from 'node:assert/strict';
import { freshMadscan, grabTarget, markFound, newRound, parseOutOfBounds, place, restoreMadscan, savedMadscan } from '../madscan.ts';
import type { SeenCard } from '../card-geometry.ts';

// A card seen square-on, `size` pixels across, with its middle at (x, y).
function seen(card: number, x: number, y: number, size: number): SeenCard {
  const half = size / 2;
  return { card, corners: [{ x: x - half, y: y - half }, { x: x + half, y: y - half }, { x: x + half, y: y + half }, { x: x - half, y: y + half }] };
}

test('placing an egg on a card replaces what was there, and taking it away forgets that it was found', () => {
  const placed = place(place(freshMadscan(), 3, 'golden'), 1, 'striped');
  const found = markFound(placed, 3);

  const moved = place(found, 3, 'silver');
  const taken = place(found, 3, null);

  assert.deepEqual(placed.placements, [{ card: 1, egg: 'striped' }, { card: 3, egg: 'golden' }]);
  assert.deepEqual(moved.placements.find(placement => placement.card === 3), { card: 3, egg: 'silver' });
  assert.deepEqual(taken.placements, [{ card: 1, egg: 'striped' }]);
  assert.deepEqual(taken.found, []);
});

test('only a card with an egg can be found, and only once', () => {
  const placed = place(freshMadscan(), 3, 'golden');

  const twice = markFound(markFound(placed, 3), 3);
  const empty = markFound(placed, 4);

  assert.deepEqual(twice.found, [3]);
  assert.equal(empty, placed);
});

test('a grab catches the egg near the middle of the picture, close enough, that is still to be found', () => {
  const placed = markFound(place(place(place(freshMadscan(), 1, 'golden'), 2, 'striped'), 3, 'spotted'), 3);

  const caught = grabTarget([seen(1, 370, 270, 90), seen(2, 300, 230, 90), seen(3, 320, 240, 90)], 640, 480, placed);
  const far = grabTarget([seen(1, 320, 240, 40)], 640, 480, placed);
  const aside = grabTarget([seen(1, 600, 240, 90)], 640, 480, placed);
  const noEgg = grabTarget([seen(9, 320, 240, 90)], 640, 480, placed);

  assert.equal(caught, 2);
  assert.equal(far, undefined);
  assert.equal(aside, undefined);
  assert.equal(noEgg, undefined);
});

test('a new round forgets what was found and keeps the eggs and the settings', () => {
  const played = { ...markFound(place(freshMadscan(), 2, 'golden'), 2), camera: 'allowed' as const, grabs: 4, grab: { n: 4, outcome: 'found' as const } };

  const next = newRound(played);

  assert.deepEqual(next.found, []);
  assert.equal(next.grabs, 0);
  assert.equal(next.grab, null);
  assert.deepEqual(next.placements, played.placements);
  assert.equal(next.camera, 'allowed');
});

test('rooms out of bounds are trimmed, kept short and listed once', () => {
  const places = parseOutOfBounds(['  Bathroom ', 'bathroom', '', 'A very long name for a room that goes on and on', 7]);

  assert.deepEqual(places, ['Bathroom', 'A very long name for a room th']);
});

test('the permission, the rooms and the eggs come back after a restart; anything odd is dropped', () => {
  const saved = savedMadscan({ ...place(freshMadscan(), 5, 'rainbow'), camera: 'allowed', outOfBounds: ['bedrooms'] });

  const restored = restoreMadscan(JSON.parse(JSON.stringify(saved)));
  const odd = restoreMadscan({ camera: 'yes', placements: [{ card: 99, egg: 'golden' }, { card: 2, egg: 'dragon' }] });

  assert.equal(restored.camera, 'allowed');
  assert.deepEqual(restored.outOfBounds, ['bedrooms']);
  assert.deepEqual(restored.placements, [{ card: 5, egg: 'rainbow' }]);
  assert.equal(odd.camera, 'not-allowed');
  assert.deepEqual(odd.placements, []);
});
