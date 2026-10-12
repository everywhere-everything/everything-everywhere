import test from 'node:test';
import assert from 'node:assert/strict';
import { buildOutputReport, parseInputReport, QUIET_OUTPUT } from '../dualsense.ts';

// A USB input report without its id byte, at rest: sticks centred, d-pad released, no fingers, half battery.
function restingReport(): DataView {
  const bytes = new Uint8Array(63);
  bytes.set([128, 128, 128, 128], 0);
  bytes[7] = 0x08;
  bytes[32] = 0x80;
  bytes[36] = 0x80;
  bytes[52] = 0x05;
  return new DataView(bytes.buffer);
}

test('a resting controller reads as centred, released and untouched', () => {
  const report = restingReport();

  const state = parseInputReport(report);

  assert.deepEqual(state.left, { x: 0, y: 0 });
  assert.equal(Object.values(state.buttons).some(Boolean), false);
  assert.deepEqual(state.touches, []);
  assert.deepEqual(state.battery, { percent: 55, charging: 'discharging' });
});

test('face buttons, shoulder buttons and the d-pad hat are decoded', () => {
  const report = restingReport();
  report.setUint8(7, 0x20 | 0x03); // cross, d-pad down-right
  report.setUint8(8, 0x08 | 0x20); // R2, options
  report.setUint8(9, 0x02); // touchpad click

  const { buttons } = parseInputReport(report);

  const pressed = Object.entries(buttons).filter(([, on]) => on).map(([name]) => name).sort();
  assert.deepEqual(pressed, ['cross', 'down', 'options', 'r2', 'right', 'touchpad']);
});

test('motion is converted to degrees a second and g', () => {
  const report = restingReport();
  report.setInt16(17, 1638, true); // yaw
  report.setInt16(23, 8192, true); // one g along y

  const { gyro, accel } = parseInputReport(report);

  assert.ok(Math.abs(gyro.y - 100) < 0.1);
  assert.equal(accel.y, 1);
});

test('a finger on the touchpad is placed as a fraction of its size', () => {
  const report = restingReport();
  // Finger 3 at x 960, y 540: x low byte, x high nibble with y low nibble, y high byte.
  report.setUint8(32, 3);
  report.setUint8(33, 960 & 0xff);
  report.setUint8(34, ((960 >> 8) & 0x0f) | ((540 & 0x0f) << 4));
  report.setUint8(35, 540 >> 4);

  const { touches } = parseInputReport(report);

  assert.deepEqual(touches, [{ id: 3, x: 0.5, y: 0.5 }]);
});

test('the output report carries light bar, player lights, rumble and trigger effects', () => {
  const output = {
    ...QUIET_OUTPUT,
    rumble: { left: 1, right: 0.5 }, lightbar: { r: 255, g: 128, b: 0 }, player: 2, micLed: 'pulse' as const,
    r2: { mode: 'resistance' as const, start: 0, force: 1 },
  };

  const report = buildOutputReport(output, true);

  assert.equal(report.length, 62);
  assert.deepEqual([...report.slice(2, 4)], [128, 255]);
  assert.equal(report[8], 2);
  assert.deepEqual([...report.slice(10, 13)], [0x01, 0, 255]);
  assert.equal(report[21], 0x05);
  assert.equal(report[41], 0x02);
  assert.equal(report[43], 0b01010 | 0x20);
  assert.deepEqual([...report.slice(44, 47)], [255, 128, 0]);
});

test('out-of-range values are clamped rather than wrapped', () => {
  const output = { ...QUIET_OUTPUT, rumble: { left: 3, right: -1 }, lightbar: { r: 900, g: NaN, b: -5 }, player: 9 };

  const report = buildOutputReport(output);

  assert.deepEqual([...report.slice(2, 4)], [0, 255]);
  assert.deepEqual([...report.slice(44, 47)], [255, 0, 0]);
  assert.equal(report[43], 0b11011 | 0x20);
  assert.equal(report[41], 0);
});
