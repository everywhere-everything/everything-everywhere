import test from 'node:test';
import assert from 'node:assert/strict';
import { DEVICE_KINDS } from '../capabilities.ts';
import { EXPERIMENTS, LAB_DEVICES, parseLabSound, parsePadOutput } from '../lab.ts';
import { QUIET_OUTPUT } from '../dualsense.ts';

test('every kind of device has a part in the lab, built or still to build', () => {
  const missing = DEVICE_KINDS.filter(kind => !LAB_DEVICES[kind]);
  const unknownExperiments = Object.values(LAB_DEVICES).flatMap(part => (part.state === 'built' && !EXPERIMENTS.includes(part.experiment) ? [part.experiment] : []));
  const emptyPlans = Object.entries(LAB_DEVICES).flatMap(([kind, part]) => (part.state === 'todo' && !part.plan.trim() ? [kind] : []));

  assert.deepEqual(missing, []);
  assert.deepEqual(unknownExperiments, []);
  assert.deepEqual(emptyPlans, []);
});

test('what the controllers show is kept within range, and anything malformed is refused', () => {
  const loud = { ...QUIET_OUTPUT, rumble: { left: 3, right: -1 }, lightbar: { r: 300, g: 12.4, b: 0 }, l2: { mode: 'section', start: 0.6, end: 0.2, force: 1 } };

  const parsed = parsePadOutput(loud);
  const badPlayer = parsePadOutput({ ...QUIET_OUTPUT, player: 9 });
  const badTrigger = parsePadOutput({ ...QUIET_OUTPUT, r2: { mode: 'explode' } });

  assert.deepEqual(parsed?.rumble, { left: 1, right: 0 });
  assert.deepEqual(parsed?.lightbar, { r: 255, g: 12, b: 0 });
  assert.deepEqual(parsed?.l2, { mode: 'section', start: 0.6, end: 0.6, force: 1 });
  assert.equal(badPlayer, undefined);
  assert.equal(badTrigger, undefined);
});

test('the lab speaks only the narrator\'s fixed sentences, in a known language and voice', () => {
  const known = parseLabSound({ kind: 'phrase', id: 'cockpit-fixed', language: 'en', engine: 'piper' });
  const madeUp = parseLabSound({ kind: 'phrase', id: 'Hello Pip', language: 'en', engine: 'piper' });
  const oddLanguage = parseLabSound({ kind: 'phrase', id: 'cockpit-fixed', language: 'fr', engine: 'piper' });

  assert.deepEqual(known, { kind: 'phrase', id: 'cockpit-fixed', language: 'en', engine: 'piper' });
  assert.equal(madeUp, undefined);
  assert.equal(oddLanguage, undefined);
});
