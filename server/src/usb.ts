// The USB devices plugged into the Pi, read from Linux's sysfs (visible read-only inside the container).
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { gamepadIds, interfaceKind, recognise, type UsbDevice, type UsbInterface } from '../../shared/usb.ts';

export const USB_ROOT = '/sys/bus/usb/devices';

const read = (file: string) => readFile(file, 'utf8').then(text => text.trim(), () => null);
const hex = async (file: string) => parseInt((await read(file)) ?? '', 16);

// `gamepads` are the names the TV's browser gives its controllers, which carry their USB ids.
export async function readUsb(gamepads: string[], root = USB_ROOT): Promise<UsbDevice[]> {
  const entries = await readdir(root).catch(() => []);
  const pads = gamepadIds(gamepads);
  const devices: UsbDevice[] = [];
  // Devices are named like 1-1 or 3-1.2; interfaces like 1-1:1.0; root hubs like usb1.
  for (const name of entries.filter(entry => /^\d+-[\d.]+$/.test(entry)).sort()) {
    const folder = path.join(root, name);
    const vendorId = await read(path.join(folder, 'idVendor'));
    const productId = await read(path.join(folder, 'idProduct'));
    if (!vendorId || !productId) continue;
    const interfaces: UsbInterface[] = [];
    for (const entry of entries.filter(item => item.startsWith(`${name}:`))) {
      const at = path.join(root, entry);
      const kind = interfaceKind(await hex(path.join(at, 'bInterfaceClass')), await hex(path.join(at, 'bInterfaceSubClass')), await hex(path.join(at, 'bInterfaceProtocol')));
      if (!interfaces.includes(kind)) interfaces.push(kind);
    }
    if ((await hex(path.join(folder, 'bDeviceClass'))) === 0x09 && !interfaces.includes('hub')) interfaces.push('hub');
    devices.push({
      vendorId, productId,
      manufacturer: await read(path.join(folder, 'manufacturer')), product: await read(path.join(folder, 'product')),
      interfaces, known: recognise(vendorId, productId, interfaces, pads),
    });
  }
  return devices;
}
