import test from 'node:test';
import assert from 'node:assert/strict';
import { aimFrom, centredAim, feelingsFor, outputFor, AIM } from '../tv/src/controls.ts';
import { createWorld, GOAL, type World } from '../tv/src/world.ts';
import { BUTTONS, type DualSenseState } from '#devices/controllers/dualsense.ts';

const CALM = { rain: false, owl: false, only: null, releases: 0 };

function still(changes: Partial<DualSenseState> = {}): DualSenseState {
  return {
    left: { x: 0, y: 0 }, right: { x: 0, y: 0 }, l2: 0, r2: 0,
    buttons: Object.fromEntries(BUTTONS.map(name => [name, false])) as DualSenseState['buttons'],
    gyro: { x: 0, y: 0, z: 0 }, accel: { x: 0, y: -1, z: 0 }, touches: [],
    battery: { percent: 80, charging: 'discharging' }, sequence: 0, ...changes,
  };
}

test('a still controller keeps the net still and does not catch', () => {
  const { input } = aimFrom(centredAim(), still(), 1 / 60);

  assert.deepEqual(input, { x: 640, y: 360, swish: false });
});

test('turning the controller moves the net by the turn', () => {
  const turning = still({ gyro: { x: 0, y: -30, z: 0 } });

  const { input } = aimFrom(centredAim(), turning, 1);

  assert.equal(input.x, 640 + 30 * AIM.pixelsPerDegree * AIM.yawSign);
});

test('a flick catches, and a held button catches only once', () => {
  const flick = still({ gyro: { x: 0, y: 0, z: 400 } });
  const pressed = still({ buttons: { ...still().buttons, cross: true } });

  const flicked = aimFrom(centredAim(), flick, 1 / 60);
  const first = aimFrom(centredAim(), pressed, 1 / 60);
  const held = aimFrom(first.aim, pressed, 1 / 60);

  assert.equal(flicked.input.swish, true);
  assert.equal(first.input.swish, true);
  assert.equal(held.input.swish, false);
});

test('clicking the touchpad re-centres a drifted net', () => {
  const drifted = { ...centredAim(), x: 20, y: 700 };
  const click = still({ buttons: { ...still().buttons, touchpad: true } });

  const { input } = aimFrom(drifted, click, 1 / 60);

  assert.deepEqual([input.x, input.y], [640, 360]);
});

test('the controller shows the player number and the catch, and the trigger stiffens as the jar fills', () => {
  const base = createWorld(2);
  const world: World = {
    ...base, tick: 10, active: ['1:ds'], jar: Array(GOAL / 2).fill('blue'),
    nets: { '1:ds': { x: 0, y: 0, speed: 0, catches: 1, lastCatch: 'blue', lastCatchTick: 10 } },
  };

  const output = outputFor(world, CALM, 0, '1:ds', 0, undefined);

  assert.equal(output.player, 1);
  assert.deepEqual(output.lightbar, { r: 110, g: 180, b: 255 });
  assert.deepEqual(output.r2, { mode: 'resistance', start: 0.15, force: 0.6 });
  assert.equal(output.micLed, 'off');
});

test('the owl makes the mute light pulse, rain patters on L2, and a hoot rumbles everyone', () => {
  const world = createWorld(2);

  const output = outputFor(world, { ...CALM, owl: true, rain: true }, 0, '1:ds', 0, undefined);
  const feeling = feelingsFor([{ kind: 'hoot', player: '2:ds', lost: null }], '1:ds', 0, undefined);

  assert.equal(output.micLed, 'pulse');
  assert.equal(output.l2.mode, 'vibration');
  assert.deepEqual(feeling, { until: 450, left: 1, right: 0 });
});
