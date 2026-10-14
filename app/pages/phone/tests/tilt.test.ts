import test from 'node:test';
import assert from 'node:assert/strict';
import { dialFromTilt, tiltAxes } from '../src/tilt.ts';

test('the dial stays where it was until the phone is tilted, then follows the lean', () => {
  assert.equal(dialFromTilt(40, 40, 0.3), 0.3);
  assert.equal(dialFromTilt(55, 40, 0.3), 0.55);
  assert.equal(dialFromTilt(25, 40, 0.3), 0.05);
});

test('the dial stops at its ends however far the phone is tilted', () => {
  assert.equal(dialFromTilt(120, 40, 0.5), 1);
  assert.equal(dialFromTilt(-80, 40, 0.5), 0);
});

test('forwards and sideways follow how the phone is turned', () => {
  const event = { beta: 30, gamma: -10 };

  assert.deepEqual(tiltAxes(event, 0), { sideways: -10, forwards: 30 });
  assert.deepEqual(tiltAxes(event, 90), { sideways: 30, forwards: 10 });
  assert.deepEqual(tiltAxes(event, 270), { sideways: -30, forwards: -10 });
  assert.deepEqual(tiltAxes({ beta: null, gamma: null }, 0), { sideways: 0, forwards: 0 });
});
