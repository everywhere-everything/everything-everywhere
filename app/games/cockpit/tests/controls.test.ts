import test from 'node:test';
import assert from 'node:assert/strict';
import { repairFrom } from '../tv/src/controls.ts';
import { BUTTONS, type DualSenseState } from '#devices/controllers/dualsense.ts';

function pad(pressed: string[] = [], l2 = 0): DualSenseState {
  const buttons = Object.fromEntries(BUTTONS.map(name => [name, pressed.includes(name)])) as DualSenseState['buttons'];
  return {
    left: { x: 0, y: 0 }, right: { x: 0, y: 0 }, l2, r2: 0, buttons, gyro: { x: 0, y: 0, z: 0 }, accel: { x: 0, y: 0, z: 1 },
    touches: [], battery: { percent: 100, charging: 'full' }, sequence: 0,
  };
}

test('a face button tightens its colour once per press, and with R1 held it fits a new part', () => {
  const first = repairFrom(pad(['circle']), pad(), null);
  const held = repairFrom(pad(['circle']), pad(['circle']), null);
  const part = repairFrom(pad(['r1', 'triangle']), pad(['r1']), null);

  assert.deepEqual(first.actions, [{ kind: 'tighten', colour: 'red' }]);
  assert.deepEqual(held.actions, []);
  assert.deepEqual(part.actions, [{ kind: 'part', colour: 'green' }]);
});

test('L2 turns the dial once it is touched, in steps, and back to zero when let go', () => {
  const resting = repairFrom(pad([], 0), undefined, null);
  const pressed = repairFrom(pad([], 0.61), undefined, resting.dial);
  const same = repairFrom(pad([], 0.615), undefined, pressed.dial);
  const released = repairFrom(pad([], 0), undefined, same.dial);

  assert.deepEqual(resting.actions, []);
  assert.deepEqual(pressed.actions, [{ kind: 'dial', level: 0.62 }]);
  assert.deepEqual(same.actions, []);
  assert.deepEqual(released.actions, [{ kind: 'dial', level: 0 }]);
});
