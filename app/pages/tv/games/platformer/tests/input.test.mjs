import test from 'node:test';
import assert from 'node:assert/strict';
import { readPad, PadTracker, deadzone, testRumble } from '../../../../../../dist/platformer/input.js';

function pad(index = 0, overrides = {}) {
  return { index, id: '054c-0ce6-Sony Interactive Entertainment Wireless Controller', connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 18 }, () => ({ value: 0, pressed: false })), ...overrides };
}
test('preserves independent sticks, analog triggers and extra buttons', () => {
  const raw = pad(2, { axes: [1, -1, 0.6, -0.5] });
  raw.buttons[6].value = 0.37;
  raw.buttons[7].value = 0.72;
  raw.buttons[17] = { pressed: true, value: 1, touched: true };
  const snapshot = readPad(raw);
  assert.equal(snapshot.kind, 'dualsense');
  assert.deepEqual(snapshot.leftStick, { x: 1, y: -1 });
  assert.ok(snapshot.rightStick.x > 0 && snapshot.rightStick.y < 0);
  assert.equal(snapshot.buttons.l2.value, 0.37);
  assert.equal(snapshot.buttons.r2.value, 0.72);
  assert.equal(snapshot.rawButtons[17].touched, true);
  assert.match(snapshot.capabilities.transport, /Not exposed/);
  assert.match(snapshot.capabilities.touchpadClick, /unverified/);
  assert.match(snapshot.capabilities.adaptiveTriggers, /Not exposed/);
});
test('unknown mappings are diagnostic-only and cannot accidentally move players', () => {
  const snapshot = readPad(pad(0, { mapping: '', axes: [1, -1, 1, -1] }));
  assert.equal(snapshot.playable, false);
  assert.equal(snapshot.leftStick.x, 0);
  assert.equal(snapshot.buttons.cross.pressed, false);
  assert.deepEqual(snapshot.rawAxes, [1, -1, 1, -1]);
  assert.equal(readPad(pad(0, { buttons: [] })).playable, false);
});
test('deadzone removes drift and invalid values, preserves endpoints', () => {
  assert.equal(deadzone(0.12), 0);
  assert.equal(deadzone(-0.18), 0);
  assert.equal(deadzone(Infinity), 0);
  assert.equal(deadzone(NaN), 0);
  assert.equal(deadzone(-1), -1);
  assert.equal(deadzone(1), 1);
});
test('multiple pads stay separate through sparse indexes and disconnects', () => {
  const tracker = new PadTracker();
  const a = pad(0); const b = pad(3);
  tracker.update([a, null, null, b]);
  b.buttons[9] = { pressed: true, value: 1 };
  const snapshots = tracker.update([a, null, null, b]);
  assert.equal(snapshots[0].pausePressed, false);
  assert.equal(snapshots[1].pausePressed, true);
  assert.equal(tracker.update([a, null, null, b])[1].pausePressed, false);
  assert.deepEqual(tracker.update([null, null, null, b]).map(p => p.index), [3]);
  assert.deepEqual(tracker.update([]), []);
});
test('a held menu button on first connection or reused index does not pause', () => {
  const tracker = new PadTracker();
  const raw = pad(); raw.buttons[9] = { pressed: true, value: 1 };
  assert.equal(tracker.update([raw])[0].pausePressed, false);
  tracker.update([]);
  assert.equal(tracker.update([raw])[0].pausePressed, false);
  raw.id = 'different device';
  assert.equal(tracker.update([raw])[0].pausePressed, false);
});
test('rumble is bounded, optional, and failures recover without gameplay errors', async () => {
  let call;
  const raw = pad(0, { vibrationActuator: { async playEffect(type, values) { call = { type, values }; return 'complete'; } } });
  assert.match(await testRumble(raw), /Confirm by feel/);
  assert.equal(call.type, 'dual-rumble');
  assert.ok(call.values.duration <= 200 && call.values.strongMagnitude <= 0.5);
  assert.match(await testRumble(undefined), /not exposed/);
  raw.vibrationActuator.playEffect = async () => { throw new Error('unsupported'); };
  assert.match(await testRumble(raw), /rejected or failed/);
});

test('a new press of the cross button is noticed once, and a held one is not', () => {
  const tracker = new PadTracker();
  const raw = pad(); raw.buttons[0] = { pressed: true, value: 1 };
  assert.equal(tracker.update([raw])[0].crossPressed, false);
  assert.equal(tracker.update([raw])[0].crossPressed, false);
  raw.buttons[0] = { pressed: false, value: 0 };
  tracker.update([raw]);
  raw.buttons[0] = { pressed: true, value: 1 };
  assert.equal(tracker.update([raw])[0].crossPressed, true);
  assert.equal(tracker.update([raw])[0].crossPressed, false);
});
