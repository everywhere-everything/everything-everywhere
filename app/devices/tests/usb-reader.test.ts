import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { readUsb } from '#devices/server/usb.ts';

async function usbFolder(files: Record<string, string>) {
  const root = await mkdtemp(path.join(tmpdir(), 'machine-room-usb-'));
  for (const [name, value] of Object.entries(files)) {
    await mkdir(path.dirname(path.join(root, name)), { recursive: true });
    await writeFile(path.join(root, name), `${value}\n`);
  }
  return root;
}

test('the USB list names each device and its interfaces, and never reads its serial number', async () => {
  const root = await usbFolder({
    'usb1/idVendor': '1d6b', 'usb1/idProduct': '0002',
    '1-1/idVendor': '2e8a', '1-1/idProduct': '000a', '1-1/manufacturer': 'Raspberry Pi', '1-1/product': 'Pico', '1-1/serial': 'E66138935F4B3A2B', '1-1/bDeviceClass': 'ef',
    '1-1:1.0/bInterfaceClass': '02', '1-1:1.0/bInterfaceSubClass': '02', '1-1:1.0/bInterfaceProtocol': '00',
    '1-2/idVendor': '054c', '1-2/idProduct': '0ce6', '1-2/bDeviceClass': '00',
    '1-2:1.3/bInterfaceClass': '03', '1-2:1.3/bInterfaceSubClass': '00', '1-2:1.3/bInterfaceProtocol': '00',
  });

  const devices = await readUsb([], root);

  assert.deepEqual(devices, [
    { vendorId: '2e8a', productId: '000a', manufacturer: 'Raspberry Pi', product: 'Pico', interfaces: ['serial'], known: null },
    { vendorId: '054c', productId: '0ce6', manufacturer: null, product: null, interfaces: ['hid'], known: 'dualsense' },
  ]);
  assert.doesNotMatch(JSON.stringify(devices), /E66138935F4B3A2B/);
  await rm(root, { recursive: true });
});

test('without a USB folder, as on a Mac, the list is empty', async () => {
  const devices = await readUsb([], '/no/such/folder');

  assert.deepEqual(devices, []);
});
