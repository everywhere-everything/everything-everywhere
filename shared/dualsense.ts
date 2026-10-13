// DualSense over USB through WebHID. Report layouts follow the Linux hid-playstation driver;
// trigger effect modes follow community reverse engineering and need checking on real hardware.
// Bluetooth uses different reports (0x31 with a CRC) and is not handled.

export const SONY_VENDOR_ID = 0x054c;
export const DUALSENSE_PRODUCT_IDS = [0x0ce6, 0x0df2] as const; // DualSense, DualSense Edge
export const INPUT_REPORT_ID = 0x01;
export const OUTPUT_REPORT_ID = 0x02;
// The size the USB report descriptor declares for output report 0x02; WebHID rejects any other length.
const OUTPUT_LENGTH = 47;

export type Stick = { x: number; y: number };
export type Vec3 = { x: number; y: number; z: number };
export type Touch = { id: number; x: number; y: number };
export const BUTTONS = ['square', 'cross', 'circle', 'triangle', 'l1', 'r1', 'l2', 'r2', 'create', 'options', 'l3', 'r3',
  'ps', 'touchpad', 'mute', 'up', 'down', 'left', 'right'] as const;
export type Button = typeof BUTTONS[number];
export type Charging = 'discharging' | 'charging' | 'full' | 'unknown';

export type DualSenseState = {
  left: Stick; right: Stick;
  l2: number; r2: number;
  buttons: Record<Button, boolean>;
  // Degrees a second around x (pitch), y (yaw) and z (roll); uncalibrated.
  gyro: Vec3;
  // In g; about 1 g points down when the controller is still.
  accel: Vec3;
  // Up to two fingers, 0..1 across and down the touchpad.
  touches: Touch[];
  battery: { percent: number; charging: Charging };
  sequence: number;
};

const stick = (x: number, y: number): Stick => ({ x: (x - 128) / 128, y: (y - 128) / 128 });
// ±2000 °/s and ±4 g full scale over a signed 16-bit range.
const GYRO_DEG_PER_UNIT = 2000 / 32768;
const ACCEL_G_PER_UNIT = 1 / 8192;
const TOUCHPAD = { width: 1920, height: 1080 };
// The d-pad is a hat: 0 is up, counting clockwise in eighths; 8 is released.
const HAT: Record<number, Button[]> = {
  0: ['up'], 1: ['up', 'right'], 2: ['right'], 3: ['down', 'right'], 4: ['down'], 5: ['down', 'left'], 6: ['left'], 7: ['up', 'left'],
};

// `data` is the input report without its id byte, as WebHID delivers it.
export function parseInputReport(data: DataView): DualSenseState {
  const byte = (i: number) => data.getUint8(i);
  const int16 = (i: number) => data.getInt16(i, true);
  const [b0, b1, b2] = [byte(7), byte(8), byte(9)];
  const hat = HAT[b0 & 0x0f] ?? [];
  const buttons = Object.fromEntries(BUTTONS.map(name => [name, false])) as Record<Button, boolean>;
  const set = (name: Button, on: number | boolean) => { buttons[name] = Boolean(on); };
  set('square', b0 & 0x10); set('cross', b0 & 0x20); set('circle', b0 & 0x40); set('triangle', b0 & 0x80);
  set('l1', b1 & 0x01); set('r1', b1 & 0x02); set('l2', b1 & 0x04); set('r2', b1 & 0x08);
  set('create', b1 & 0x10); set('options', b1 & 0x20); set('l3', b1 & 0x40); set('r3', b1 & 0x80);
  set('ps', b2 & 0x01); set('touchpad', b2 & 0x02); set('mute', b2 & 0x04);
  for (const direction of hat) set(direction, true);
  const touches: Touch[] = [];
  for (const offset of [32, 36]) {
    const contact = byte(offset);
    if (contact & 0x80) continue; // high bit set means no finger
    const x = byte(offset + 1) | ((byte(offset + 2) & 0x0f) << 8);
    const y = (byte(offset + 2) >> 4) | (byte(offset + 3) << 4);
    touches.push({ id: contact & 0x7f, x: x / TOUCHPAD.width, y: y / TOUCHPAD.height });
  }
  const status = byte(52);
  const level = status & 0x0f;
  const charge = status >> 4;
  const charging: Charging = charge === 0 ? 'discharging' : charge === 1 ? 'charging' : charge === 2 ? 'full' : 'unknown';
  return {
    left: stick(byte(0), byte(1)), right: stick(byte(2), byte(3)),
    l2: byte(4) / 255, r2: byte(5) / 255,
    buttons,
    gyro: { x: int16(15) * GYRO_DEG_PER_UNIT, y: int16(17) * GYRO_DEG_PER_UNIT, z: int16(19) * GYRO_DEG_PER_UNIT },
    accel: { x: int16(21) * ACCEL_G_PER_UNIT, y: int16(23) * ACCEL_G_PER_UNIT, z: int16(25) * ACCEL_G_PER_UNIT },
    touches,
    battery: { percent: charging === 'full' ? 100 : Math.min(100, level * 10 + 5), charging },
    sequence: byte(6),
  };
}

// Positions and forces are 0..1 along the trigger's travel.
export type TriggerEffect =
  | { mode: 'off' }
  | { mode: 'resistance'; start: number; force: number }
  | { mode: 'section'; start: number; end: number; force: number }
  | { mode: 'vibration'; start: number; amplitude: number; frequency: number };
export type MicLed = 'off' | 'on' | 'pulse';
export type DualSenseOutput = {
  // 0..1 for the strong (left) and light (right) rumble motors.
  rumble: { left: number; right: number };
  lightbar: { r: number; g: number; b: number };
  // 0 for none, 1-4 for the player number pattern the PS5 uses.
  player: number;
  micLed: MicLed;
  l2: TriggerEffect; r2: TriggerEffect;
};

export const QUIET_OUTPUT: DualSenseOutput = {
  rumble: { left: 0, right: 0 }, lightbar: { r: 0, g: 0, b: 0 }, player: 0, micLed: 'off',
  l2: { mode: 'off' }, r2: { mode: 'off' },
};

const PLAYER_PATTERNS = [0, 0b00100, 0b01010, 0b10101, 0b11011];
const unit = (value: number) => Math.round(Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0)) * 255);
const colour = (value: number) => Math.round(Math.max(0, Math.min(255, Number.isFinite(value) ? value : 0)));

function triggerBytes(effect: TriggerEffect): number[] {
  switch (effect.mode) {
    case 'off': return [0x05];
    case 'resistance': return [0x01, unit(effect.start), unit(effect.force)];
    case 'section': return [0x02, unit(effect.start), unit(effect.end), unit(effect.force)];
    case 'vibration': return [0x06, Math.round(Math.max(1, Math.min(255, effect.frequency))), unit(effect.amplitude), unit(effect.start)];
  }
}

// `releaseLightbar` turns off the blue fade-in the controller plays after connecting; send it on the first report.
export function buildOutputReport(output: DualSenseOutput, releaseLightbar = false): Uint8Array {
  const report = new Uint8Array(OUTPUT_LENGTH);
  report[0] = 0x01 | 0x02 | 0x04 | 0x08; // rumble, haptics select, right and left trigger effects
  report[1] = 0x01 | 0x04 | 0x10; // mic LED, light bar, player LEDs
  report[2] = unit(output.rumble.right);
  report[3] = unit(output.rumble.left);
  report[8] = { off: 0, on: 1, pulse: 2 }[output.micLed];
  report.set(triggerBytes(output.r2), 10);
  report.set(triggerBytes(output.l2), 21);
  report[38] = 0x04 | (releaseLightbar ? 0x02 : 0); // newer firmware's rumble flag, light bar setup
  if (releaseLightbar) report[41] = 0x02;
  report[43] = PLAYER_PATTERNS[Math.max(0, Math.min(4, Math.round(output.player)))] | 0x20; // 0x20: change without fading
  report[44] = colour(output.lightbar.r);
  report[45] = colour(output.lightbar.g);
  report[46] = colour(output.lightbar.b);
  return report;
}

export const HID_FILTERS = DUALSENSE_PRODUCT_IDS.map(productId => ({ vendorId: SONY_VENDOR_ID, productId }));
