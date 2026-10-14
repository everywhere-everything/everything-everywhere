import test from 'node:test';
import assert from 'node:assert/strict';
import { PREFLIGHT_AGAIN_AFTER_MS, answer, planPreflight, preflightNeed, rgb, startPreflight, type PreflightReport } from '../preflight.ts';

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

function lastPreflight(at: number, results: PreflightReport['results']): PreflightReport {
  return { at: new Date(at).toISOString(), ended: 'finished', results };
}

test('the first start runs the preflight', () => {
  const need = preflightNeed(null, ['tv'], Date.now());

  assert.equal(need, 'due');
});

test('a later start with the same devices goes straight into the round', () => {
  const now = Date.parse('2026-10-14T19:00:00Z');
  const last = lastPreflight(now - 10 * 60 * 1000, { tv: 'answered', phone: 'silent' });

  const need = preflightNeed(last, ['tv'], now);

  assert.equal(need, 'not-due');
});

test('a device that was not in the last preflight brings it back', () => {
  const now = Date.parse('2026-10-14T19:00:00Z');
  const last = lastPreflight(now - 10 * 60 * 1000, { tv: 'answered' });

  const need = preflightNeed(last, ['tv', 'controllers'], now);

  assert.equal(need, 'due');
});

test('a long break brings the preflight back', () => {
  const now = Date.parse('2026-10-14T19:00:00Z');
  const last = lastPreflight(now - PREFLIGHT_AGAIN_AFTER_MS, { tv: 'answered' });

  const need = preflightNeed(last, ['tv'], now);

  assert.equal(need, 'due');
});

test('colours become channels, and nonsense becomes white', () => {
  assert.deepEqual(rgb('#ff8000'), [255, 128, 0]);
  assert.deepEqual(rgb('orange'), [255, 255, 255]);
});
