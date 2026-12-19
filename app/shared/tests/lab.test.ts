import test from 'node:test';
import assert from 'node:assert/strict';
import { DEVICE_KINDS } from '#devices/capabilities.ts';
import { EXPERIMENTS, LAB_DEVICES, offeredExperiments, setUpKinds, parseDeckKey, parseLabSound, parsePadOutput, parsePhoneReport, parsePictureSignal } from '../lab.ts';
import { QUIET_OUTPUT } from '#devices/controllers/dualsense.ts';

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

test('every kind of device has an experiment built', () => {
  const todo = DEVICE_KINDS.filter(kind => LAB_DEVICES[kind].state !== 'built');

  assert.deepEqual(todo, []);
});

test('a Stream Deck key is a colour, a known picture or nothing', () => {
  const fill = parseDeckKey({ kind: 'fill', colour: '#FF8800' });
  const picture = parseDeckKey({ kind: 'picture', picture: 'rocket' });
  const unknown = parseDeckKey({ kind: 'picture', picture: 'cat' });
  const named = parseDeckKey({ kind: 'fill', colour: 'orange' });

  assert.deepEqual(fill, { kind: 'fill', colour: '#ff8800' });
  assert.deepEqual(picture, { kind: 'picture', picture: 'rocket' });
  assert.equal(unknown, undefined);
  assert.equal(named, undefined);
});

test('a phone reports only short words and numbers', () => {
  const object = parsePhoneReport({ kind: 'object', label: 'teddy bear<script>', object: 'teddy-bear', score: 0.8 });
  const tilt = parsePhoneReport({ kind: 'tilt', sideways: 500, forwards: -12.341 });
  const colour = parsePhoneReport({ kind: 'colour', colour: 'purple', rgb: [1, 2, 3] });

  assert.deepEqual(object, { kind: 'object', label: 'teddy bearscript', object: 'teddy-bear', score: 0.8 });
  assert.deepEqual(tilt, { kind: 'tilt', sideways: 180, forwards: -12.34 });
  assert.equal(colour, undefined);
});

test('the Dev lab offers experiments only for devices that are set up', () => {
  const kinds = setUpKinds({ items: [{ kind: 'stream-deck', count: 1 }, { kind: 'printer', count: 0 }] }, { phone: 2 });

  const offered = offeredExperiments(kinds);

  assert.ok(offered.includes('stream-deck'));
  assert.ok(offered.includes('phone'));
  assert.ok(offered.includes('screen'));
  assert.ok(!offered.includes('printer'));
  assert.ok(!offered.includes('music-keyboard'));
});

test('the live picture passes only connection details of a sensible size', () => {
  const offer = parsePictureSignal({ kind: 'offer', sdp: 'v=0\r\no=- 1 2 IN IP4 127.0.0.1\r\n' });
  const huge = parsePictureSignal({ kind: 'offer', sdp: `v=0${'a'.repeat(30_000)}` });
  const notSdp = parsePictureSignal({ kind: 'answer', sdp: '<script>' });
  const candidate = parsePictureSignal({ kind: 'candidate', candidate: 'candidate:1 1 udp 2122260223 192.168.1.20 54321 typ host', mid: '0', line: 0 });
  const last = parsePictureSignal({ kind: 'candidate', candidate: '', mid: 7, line: -1 });
  const odd = parsePictureSignal({ kind: 'candidate', candidate: 'hello' });

  assert.equal(offer?.kind, 'offer');
  assert.equal(huge, undefined);
  assert.equal(notSdp, undefined);
  assert.deepEqual(candidate, { kind: 'candidate', candidate: 'candidate:1 1 udp 2122260223 192.168.1.20 54321 typ host', mid: '0', line: 0 });
  assert.deepEqual(last, { kind: 'candidate', candidate: '', mid: null, line: null });
  assert.equal(odd, undefined);
});
