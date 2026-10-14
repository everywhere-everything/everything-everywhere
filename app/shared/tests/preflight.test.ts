import test from 'node:test';
import assert from 'node:assert/strict';
import { answer, planPreflight, rgb, startPreflight } from '../preflight.ts';

test('a Pi and a TV alone get the screen', () => {
  const parts = planPreflight({ pi: 1, tv: 1 }, 'absent');

  assert.deepEqual(parts, ['tv']);
});

test('every device that is here takes part', () => {
  const parts = planPreflight({ tv: 1, 'stream-deck': 1, 'music-keyboard': 1, 'pico-panel': 1, phone: 2, parent: 1, dualsense: 2, gamepad: 1 }, 'ready');

  assert.deepEqual(parts, ['tv', 'stream-deck', 'music-keyboard', 'pico-panel', 'phone', 'laptop', 'controllers', 'speaker']);
});

test('all devices show their part together, then the finale', () => {
  const preflight = startPreflight(['tv', 'phone']);

  assert.deepEqual(preflight.steps.map(step => step.part), ['together', 'finale']);
  assert.deepEqual(preflight.results, { tv: 'silent', phone: 'silent' });
});

test('a device that takes part can answer at any time, and others are ignored', () => {
  const preflight = startPreflight(['tv', 'phone']);

  const early = answer(preflight, 'phone');
  const late = answer({ ...preflight, step: 1 }, 'phone');
  const stranger = answer(preflight, 'speaker');

  assert.equal(early.results.phone, 'answered');
  assert.equal(late.results.phone, 'answered');
  assert.equal(stranger, preflight);
});

test('colours become channels, and nonsense becomes white', () => {
  assert.deepEqual(rgb('#ff8000'), [255, 128, 0]);
  assert.deepEqual(rgb('orange'), [255, 255, 255]);
});
