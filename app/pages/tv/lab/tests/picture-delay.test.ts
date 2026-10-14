import test from 'node:test';
import assert from 'node:assert/strict';
import { DelayTimer } from '../src/picture-delay.ts';

// Flashes every second from light to dark and back; the camera's frames show each one `lag` ms later.
function film(timer: DelayTimer, flashes: number, lag: number) {
  for (let i = 0; i < flashes; i++) {
    const at = 1000 * (i + 1);
    const shade = i % 2 === 0 ? 'light' : 'dark';
    timer.flash(shade, at);
    for (let frame = at; frame < at + 1000; frame += 33) timer.sample(frame < at + lag ? (shade === 'light' ? 20 : 220) : (shade === 'light' ? 220 : 20), frame);
  }
}

test('the delay is the time from each flash to the first frame that shows it, after the first flashes', () => {
  const timer = new DelayTimer();

  film(timer, 8, 200);

  assert.equal(timer.delays.length, 6);
  assert.ok(timer.delays.every(delay => delay >= 200 && delay < 233));
  assert.equal(timer.missed, 0);
});

test('a camera pointed away sees no contrast, so nothing is timed and the flashes count as missed', () => {
  const timer = new DelayTimer();

  for (let i = 0; i < 6; i++) {
    timer.flash(i % 2 === 0 ? 'light' : 'dark', 1000 * (i + 1));
    timer.sample(120, 1000 * (i + 1) + 100);
  }

  assert.equal(timer.middle(), undefined);
  assert.equal(timer.missed, 3);
});
