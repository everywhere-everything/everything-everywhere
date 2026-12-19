import type { DeviceKind } from './capabilities.ts';

// What USB says about a device plugged into the Pi. Serial numbers and where it is plugged in are never read.
export type UsbDevice = {
  vendorId: string; productId: string;
  manufacturer: string | null; product: string | null;
  // The kinds of interface it offers, such as 'hid', 'audio', 'midi' or 'video'.
  interfaces: UsbInterface[];
  // A device kind Machine Room has a manifest for, 'not-for-play' for hubs and drives, or null when unknown.
  known: DeviceKind | 'not-for-play' | null;
};
export type UsbInterface = 'hid' | 'keyboard' | 'mouse' | 'audio' | 'midi' | 'video' | 'storage' | 'hub' | 'serial' | 'wireless' | 'vendor' | 'other';

// USB interface class, subclass and protocol, as the USB-IF numbers them, to a plain word.
export function interfaceKind(klass: number, subclass: number, protocol: number): UsbInterface {
  if (klass === 0x03 && subclass === 0x01 && protocol === 0x01) return 'keyboard';
  if (klass === 0x03 && subclass === 0x01 && protocol === 0x02) return 'mouse';
  if (klass === 0x03) return 'hid';
  if (klass === 0x01 && subclass === 0x03) return 'midi';
  if (klass === 0x01) return 'audio';
  if (klass === 0x0e) return 'video';
  if (klass === 0x08) return 'storage';
  if (klass === 0x09) return 'hub';
  if (klass === 0x02 || klass === 0x0a) return 'serial';
  if (klass === 0xe0) return 'wireless';
  if (klass === 0xff) return 'vendor';
  return 'other';
}

const DUALSENSE = new Set(['054c:0ce6', '054c:0df2']);
const ELGATO = '0fd9';

// Which manifest a device matches. `gamepads` are the vendor:product pairs the TV's browser sees as gamepads.
export function recognise(vendorId: string, productId: string, interfaces: UsbInterface[], gamepads: Set<string>): UsbDevice['known'] {
  const id = `${vendorId}:${productId}`;
  if (DUALSENSE.has(id)) return 'dualsense';
  if (vendorId === ELGATO) return 'stream-deck';
  if (gamepads.has(id)) return 'gamepad';
  if (interfaces.includes('midi')) return 'music-keyboard';
  if (interfaces.includes('video')) return 'webcam';
  if (interfaces.includes('keyboard')) return 'keyboard';
  if (interfaces.includes('mouse')) return 'mouse';
  if (interfaces.length && interfaces.every(kind => kind === 'hub' || kind === 'storage')) return 'not-for-play';
  return null;
}

// Chrome names a gamepad like "Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)".
export function gamepadIds(names: string[]): Set<string> {
  const ids = new Set<string>();
  for (const name of names) {
    const match = /Vendor: ([0-9a-f]{4}) Product: ([0-9a-f]{4})/i.exec(name);
    if (match) ids.add(`${match[1].toLowerCase()}:${match[2].toLowerCase()}`);
  }
  return ids;
}
