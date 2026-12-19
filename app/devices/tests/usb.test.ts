import test from 'node:test';
import assert from 'node:assert/strict';
import { gamepadIds, interfaceKind, recognise } from '#devices/usb.ts';
import { agentPrompt, deviceReport } from '#devices/device-report.ts';

test('interface classes become plain words', () => {
  const kinds = [interfaceKind(3, 1, 1), interfaceKind(3, 0, 0), interfaceKind(1, 3, 0), interfaceKind(1, 1, 0), interfaceKind(0x0e, 1, 0), interfaceKind(0xff, 0, 0)];

  assert.deepEqual(kinds, ['keyboard', 'hid', 'midi', 'audio', 'video', 'vendor']);
});

test('devices with a manifest are recognised, and the rest are unknown', () => {
  const pads = gamepadIds(['Wireless Controller (STANDARD GAMEPAD Vendor: 2DC8 Product: 6001)']);

  const known = [
    recognise('054c', '0ce6', ['audio', 'hid'], pads), recognise('0fd9', '0063', ['hid'], pads), recognise('2dc8', '6001', ['hid'], pads),
    recognise('1234', '0001', ['midi'], pads), recognise('05e3', '0610', ['hub'], pads), recognise('2e8a', '000a', ['serial', 'vendor'], pads),
  ];

  assert.deepEqual(known, ['dualsense', 'stream-deck', 'gamepad', 'music-keyboard', 'not-for-play', null]);
});

test('a device report holds what USB says and what the parent wrote, and nothing else', () => {
  const device = { vendorId: '2e8a', productId: '000a', manufacturer: 'Raspberry Pi', product: 'Pico', interfaces: ['serial' as const], known: null };

  const report = deviceReport(device, { what: 'A Pico with a big arcade button', can: ['press', 'light'], notes: '' }, '20261014T100000Z-1');

  assert.match(report, /USB id: 2e8a:000a/);
  assert.match(report, /What it could do in a game: press, light/);
  assert.doesNotMatch(report, /Notes:/);
  assert.match(agentPrompt(report), /^In my Machine Room clone, use the add-device skill/);
});
