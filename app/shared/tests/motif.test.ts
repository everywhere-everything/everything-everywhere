import test from 'node:test';
import assert from 'node:assert/strict';
import { SHOOTING_EVERY_MS, shootingStar } from '../motif.ts';

// When each shooting star is in the sky over the first minutes, sampled every 50 ms.
function crossings(minutes: number): number[] {
  const starts: number[] = [];
  let crossing = false;
  for (let time = 0; time < minutes * 60_000; time += 50) {
    const star = shootingStar(time, 1280, 720);
    if (star && !crossing) starts.push(time);
    crossing = Boolean(star);
  }
  return starts;
}

test('a shooting star crosses once in every period, never two at once', () => {
  const starts = crossings(5);

  assert.equal(starts.length, (5 * 60_000) / SHOOTING_EVERY_MS);
  assert.ok(starts.every((start, i) => Math.floor(start / SHOOTING_EVERY_MS) === i));
});

test('shooting stars come at irregular moments, a few seconds apart at least', () => {
  const starts = crossings(5);

  const gaps = starts.slice(1).map((start, i) => start - starts[i]);

  assert.ok(Math.min(...gaps) >= 4_000);
  assert.ok(new Set(gaps.map(gap => Math.round(gap / 1000))).size > 3);
});

test('a shooting star starts in the upper sky and travels down to the right', () => {
  const start = crossings(1)[0];

  const early = shootingStar(start + 100, 1280, 720)!;
  const late = shootingStar(start + 800, 1280, 720)!;

  assert.ok(early.y < 720 * 0.5);
  assert.ok(late.x > early.x && late.y > early.y);
});
