import { buildOutputReport, HID_FILTERS, INPUT_REPORT_ID, OUTPUT_REPORT_ID, QUIET_OUTPUT, parseInputReport } from './dualsense.ts';
import type { DualSenseOutput, DualSenseState } from './dualsense.ts';

// The parts of WebHID used here; TypeScript's DOM library does not include it yet.
type HidDevice = EventTarget & {
  opened: boolean; productId: number; productName: string;
  open(): Promise<void>; close(): Promise<void>;
  sendReport(id: number, data: Uint8Array): Promise<void>;
};
type HidInputEvent = Event & { device: HidDevice; reportId: number; data: DataView };
type HidConnectionEvent = Event & { device: HidDevice };
type Hid = EventTarget & {
  getDevices(): Promise<HidDevice[]>;
  requestDevice(options: { filters: object[] }): Promise<HidDevice[]>;
};
const hid = (globalThis.navigator as Navigator & { hid?: Hid } | undefined)?.hid;

export type Transport = 'usb' | 'bluetooth';

export class DualSense {
  state: DualSenseState | undefined;
  transport: Transport = 'usb';
  private wanted: DualSenseOutput = QUIET_OUTPUT;
  private sent = '';
  private released = false;
  private sending = false;

  readonly device: HidDevice;

  constructor(device: HidDevice) {
    this.device = device;
    device.addEventListener('inputreport', event => {
      const { reportId, data } = event as HidInputEvent;
      // USB sends report 0x01 with 63 bytes; Bluetooth sends 0x31 (or a short 0x01 before it is set up).
      if (reportId !== INPUT_REPORT_ID || data.byteLength < 63) { this.transport = 'bluetooth'; return; }
      this.state = parseInputReport(data);
    });
  }

  get name(): string { return this.device.productName || 'DualSense'; }

  // Set what the controller should show; only changes are sent, at most one report in flight.
  set(output: DualSenseOutput): void {
    this.wanted = output;
    void this.flush();
  }

  private async flush(): Promise<void> {
    if (this.sending || this.transport !== 'usb' || !this.device.opened) return;
    const key = JSON.stringify(this.wanted);
    if (key === this.sent && this.released) return;
    this.sending = true;
    try {
      await this.device.sendReport(OUTPUT_REPORT_ID, buildOutputReport(this.wanted, !this.released));
      this.sent = key; this.released = true;
    } catch (error) {
      // Also what happens when a controller is unplugged mid-send; the disconnect event removes it.
      // The next change to what is wanted tries again.
      console.warn('DualSense output failed', error);
      return;
    } finally {
      this.sending = false;
    }
    if (JSON.stringify(this.wanted) !== this.sent) void this.flush();
  }

  async quiet(): Promise<void> {
    this.set(QUIET_OUTPUT);
  }
}

// Every DualSense the page may use, in the order they were opened. The kiosk pre-approves them by policy;
// a normal browser needs one click on a button that calls `request()`.
export class DualSenses {
  readonly pads: DualSense[] = [];
  readonly available = hid !== undefined;
  onChange: () => void = () => {};

  async start(): Promise<void> {
    if (!hid) return;
    hid.addEventListener('connect', event => void this.add((event as HidConnectionEvent).device));
    hid.addEventListener('disconnect', event => this.remove((event as HidConnectionEvent).device));
    for (const device of await hid.getDevices()) await this.add(device);
  }

  async request(): Promise<void> {
    if (!hid) return;
    for (const device of await hid.requestDevice({ filters: HID_FILTERS })) await this.add(device);
  }

  private async add(device: HidDevice): Promise<void> {
    if (this.pads.some(pad => pad.device === device)) return;
    if (!HID_FILTERS.some(filter => filter.productId === device.productId)) return;
    try {
      if (!device.opened) await device.open();
    } catch {
      return; // Another program holds it, or the OS denied access.
    }
    this.pads.push(new DualSense(device));
    this.onChange();
  }

  private remove(device: HidDevice): void {
    const index = this.pads.findIndex(pad => pad.device === device);
    if (index < 0) return;
    this.pads.splice(index, 1);
    this.onChange();
  }
}
