import test from 'node:test';
import assert from 'node:assert/strict';
import { CONTROLLER_TURN_MS, answer, planPreflight, rgb, startPreflight } from '../preflight.ts';

test('a Pi and a TV alone get the screen and the finale', () => {
  const steps = planPreflight({ pi: 1, tv: 1 }, 'absent');

  assert.deepEqual(steps.map(step => step.part), ['tv', 'finale']);
});

test('the spark visits every device that is here, each controller taking a turn', () => {
  const steps = planPreflight({ tv: 1, 'stream-deck': 1, 'pico-panel': 1, phone: 2, dualsense: 2, gamepad: 1 }, 'ready');

  assert.deepEqual(steps.map(step => step.part), ['tv', 'stream-deck', 'pico-panel', 'phone', 'controllers', 'speaker', 'finale']);
  assert.ok(steps.find(step => step.part === 'controllers')!.ms > 3 * CONTROLLER_TURN_MS);
});

test('a device answers only once its turn has come', () => {
  const preflight = startPreflight(planPreflight({ tv: 1, phone: 1 }, 'absent'));

  const early = answer(preflight, 'phone');
  const later = answer({ ...preflight, step: 1 }, 'phone');
  const stranger = answer(preflight, 'speaker');

  assert.equal(early.results.phone, 'silent');
  assert.equal(later.results.phone, 'answered');
  assert.equal(stranger, preflight);
});

test('colours become channels, and nonsense becomes white', () => {
  assert.deepEqual(rgb('#ff8000'), [255, 128, 0]);
  assert.deepEqual(rgb('orange'), [255, 255, 255]);
});
