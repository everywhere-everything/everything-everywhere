// The browser's standard layout is translated into DualSense vocabulary here.
// Transport and proprietary DualSense affordances are never inferred from it.
export const BUTTONS = ['cross', 'circle', 'square', 'triangle', 'l1', 'r1', 'l2', 'r2',
  'create', 'options', 'l3', 'r3', 'up', 'down', 'left', 'right', 'ps'] as const;
export type ButtonName = typeof BUTTONS[number];
export type RawPad = {
  index: number; id: string; mapping: string; connected: boolean;
  axes: readonly number[];
  buttons: readonly { value: number; pressed: boolean; touched?: boolean }[];
  vibrationActuator?: { playEffect?: (type: string, effect: object) => Promise<string>; reset?: () => Promise<unknown> } | null;
};
export type PadSnapshot = {
  index: number; id: string; kind: 'dualsense' | 'standard-gamepad' | 'unknown';
  mapping: string; playable: boolean;
  leftStick: { x: number; y: number }; rightStick: { x: number; y: number };
  buttons: Record<ButtonName, { value: number; pressed: boolean }>;
  rawAxes: number[]; rawButtons: { value: number; pressed: boolean; touched: boolean }[];
  pausePressed: boolean; restartPressed: boolean;
  capabilities: Record<string, string>;
};

const finite = (n: number, min: number, max: number) => Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : 0;
export function deadzone(value: number, zone = 0.18): number {
  const v = finite(value, -1, 1);
  return Math.abs(v) <= zone ? 0 : Math.sign(v) * (Math.abs(v) - zone) / (1 - zone);
}

export function readPad(pad: RawPad): PadSnapshot {
  const playable = pad.connected && pad.mapping === 'standard' && pad.buttons.length >= 17 && pad.axes.length >= 4;
  const rawButtons = Array.from(pad.buttons, b => ({ value: finite(b.value, 0, 1), pressed: b.pressed === true, touched: b.touched === true }));
  const buttons = Object.fromEntries(BUTTONS.map((name, i) => [name, playable
    ? { value: rawButtons[i].value, pressed: rawButtons[i].pressed }
    : { value: 0, pressed: false }])) as PadSnapshot['buttons'];
  const sony = /dualsense|054c.*(?:0ce6|0df2)/i.test(pad.id);
  return {
    index: pad.index, id: pad.id, kind: sony ? 'dualsense' : playable ? 'standard-gamepad' : 'unknown',
    mapping: pad.mapping, playable,
    leftStick: { x: playable ? deadzone(pad.axes[0]) : 0, y: playable ? deadzone(pad.axes[1]) : 0 },
    rightStick: { x: playable ? deadzone(pad.axes[2]) : 0, y: playable ? deadzone(pad.axes[3]) : 0 },
    buttons, rawAxes: Array.from(pad.axes, n => finite(n, -1, 1)), rawButtons,
    pausePressed: false, restartPressed: false,
    capabilities: {
      transport: 'Not exposed by Gamepad API — connect by USB for this test',
      sticks: playable ? 'Browser standard mapping observed; hardware test pending' : 'Unmapped',
      analogTriggers: playable ? 'L2/R2 values exposed; hardware test pending' : 'Unmapped',
      rumble: typeof pad.vibrationActuator?.playEffect === 'function' ? 'API present; physical feedback unverified' : 'Not exposed',
      advancedHaptics: 'Not implemented; browser rumble is a separate capability',
      gyro: 'Not exposed by this adapter', accelerometer: 'Not exposed by this adapter',
      touchpadPosition: 'Not exposed by this adapter',
      touchpadClick: rawButtons.length > 17 ? 'Extra buttons observed; touchpad mapping unverified' : 'Not exposed',
      adaptiveTriggers: 'Not exposed by this adapter', lightBar: 'Not exposed by this adapter',
      speaker: 'Not used', microphone: 'Not accessed',
    },
  };
}

export class PadTracker {
  private previous = new Map<number, PadSnapshot>();
  update(pads: readonly (RawPad | null)[]): PadSnapshot[] {
    const next = new Map<number, PadSnapshot>();
    for (const raw of pads) {
      if (!raw?.connected) continue;
      const pad = readPad(raw);
      const old = this.previous.get(raw.index);
      // Suppress menu edges on first observation and when an index is reused.
      if (old?.id === pad.id && old.playable && pad.playable) {
        pad.pausePressed = pad.buttons.options.pressed && !old.buttons.options.pressed;
        pad.restartPressed = pad.buttons.triangle.pressed && !old.buttons.triangle.pressed;
      }
      next.set(raw.index, pad);
    }
    this.previous = next;
    return [...next.values()].sort((a, b) => a.index - b.index);
  }
  clear(): void { this.previous.clear(); }
}

export async function testRumble(pad: RawPad | undefined): Promise<string> {
  const actuator = pad?.vibrationActuator;
  if (typeof actuator?.playEffect !== 'function') return 'Rumble is not exposed by this browser/device.';
  try {
    const result = await actuator.playEffect('dual-rumble', { duration: 180, startDelay: 0, strongMagnitude: 0.3, weakMagnitude: 0.5 });
    return result === 'complete' ? 'Rumble request completed. Confirm by feel; the API cannot verify the motors.' : `Rumble request: ${result}.`;
  } catch {
    return 'Rumble was rejected or failed. Running and jumping still work.';
  }
}
