import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clock, ending, newlyFound } from '../tv/src/round.ts';
import { freshMadscan, markFound, place } from '#games/madscan/madscan.ts';

test('a round is won when every placed egg is found, and only then', () => {
  const placed = place(place(freshMadscan(), 2, 'golden'), 5, 'striped');
  const oneFound = markFound(placed, 2);

  const before = ending(oneFound, 10, 300);
  const after = ending(markFound(oneFound, 5), 10, 300);

  assert.equal(before, undefined);
  assert.equal(after, 'won');
});

test('a round ends when the time is up', () => {
  const placed = place(freshMadscan(), 2, 'golden');

  const ended = ending(placed, 300, 300);

  assert.equal(ended, 'time-up');
});

test('the clock shows minutes and seconds, rounding up and never below zero', () => {
  assert.equal(clock(245.2), '4:06');
  assert.equal(clock(9), '0:09');
  assert.equal(clock(-3), '0:00');
});

test('newly found cards are the ones that were not found before', () => {
  assert.deepEqual(newlyFound([2], [2, 5]), [5]);
});
