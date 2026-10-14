import { CAPABILITIES, type Capability } from './capabilities.ts';
import type { UsbDevice } from './usb.ts';

// What the parent says about a device Machine Room does not know yet.
export type DeviceNotes = { what: string; can: Capability[]; notes: string };

// The text a parent copies to share a device. It holds only what USB says and what the parent wrote:
// no serial numbers, addresses, names or anything from the family's sessions.
export function deviceReport(device: UsbDevice, notes: DeviceNotes, release: string | null): string {
  const named = [device.manufacturer, device.product].filter(Boolean).join(' ') || 'Unnamed USB device';
  return [
    `## Device report: ${named}`,
    '',
    `- USB id: ${device.vendorId}:${device.productId}`,
    `- Maker and product, as the device names itself: ${device.manufacturer ?? 'not given'}; ${device.product ?? 'not given'}`,
    `- Interfaces: ${device.interfaces.join(', ') || 'none listed'}`,
    `- Machine Room release: ${release ?? 'development'}`,
    '',
    `What it is: ${notes.what.trim() || 'not said'}`,
    '',
    `What it could do in a game: ${notes.can.length ? notes.can.join(', ') : 'not said'}`,
    '',
    notes.notes.trim() ? `Notes: ${notes.notes.trim()}` : '',
  ].filter((line, i, lines) => !(line === '' && lines[i - 1] === '')).join('\n').trim();
}

// For a coding agent working in the family's own clone of Machine Room.
export function agentPrompt(report: string): string {
  return `In my Machine Room clone, use the add-device skill to add this device. Propose the plan before writing code.\n\n${report}`;
}

export const SHAREABLE_CAPABILITIES: readonly Capability[] = CAPABILITIES.filter(capability => capability !== 'parent');
