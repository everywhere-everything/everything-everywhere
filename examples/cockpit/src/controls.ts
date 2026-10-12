// The pilot's DualSense: the stick flies, and the controller shows and feels the engine's state.
import { MAX_MALFUNCTION } from '../../../shared/protocol.ts';
import type { DualSenseOutput, DualSenseState } from '../../../shared/dualsense.ts';
import { QUIET_OUTPUT } from '../../../shared/dualsense.ts';
import type { World, WorldEvent } from './world.ts';

const DEADZONE = 0.12;

export function pilotFrom(state: DualSenseState): { x: number; y: number } {
  const dead = (v: number) => (Math.abs(v) < DEADZONE ? 0 : v);
  const pad = state.buttons;
  return {
    x: dead(state.left.x) || (pad.right ? 1 : pad.left ? -1 : 0),
    y: dead(state.left.y) || (pad.down ? 1 : pad.up ? -1 : 0),
  };
}

export type Jolt = { until: number; left: number; right: number };

// Short rumbles for what just happened in the engine.
export function joltFor(events: WorldEvent[], now: number, previous: Jolt | undefined): Jolt | undefined {
  let jolt = previous && previous.until > now ? previous : undefined;
  for (const event of events) {
    if (event.kind === 'wrong') jolt = { until: now + 500, left: 1, right: 0.4 };
    if (event.kind === 'fault') jolt = { until: now + 250, left: 0.5, right: 0 };
    if (event.kind === 'fixed') jolt = { until: now + 150, left: 0, right: 0.5 };
    if (event.kind === 'ring') jolt = { until: now + 90, left: 0, right: 0.35 };
  }
  return jolt;
}

const step = (value: number, size = 0.1) => Number((Math.round(value / size) * size).toFixed(2));

export function outputFor(world: World, pilot: boolean, now: number, jolt: Jolt | undefined): DualSenseOutput {
  // The other seat's controller rests: dim, still and quiet.
  if (!pilot) return { ...QUIET_OUTPUT, player: 2, lightbar: { r: 30, g: 30, b: 40 } };
  const m = world.malfunction / MAX_MALFUNCTION;
  const blink = Math.floor(now / 250) % 2 === 0;
  // Green when all is well, amber while something is broken, flashing red while malfunctioning.
  const lightbar = world.malfunction > 0
    ? (blink ? { r: 255, g: 40, b: 20 } : { r: 60, g: 0, b: 0 })
    : world.fault ? { r: 255, g: 150, b: 0 } : { r: 60, g: 200, b: 80 };
  // A rough engine grumbles in the hands; the stick's trigger shudders with it.
  const grumble = m * (0.25 + 0.15 * Math.sin(now / 90));
  return {
    rumble: { left: step(Math.max(grumble, jolt?.left ?? 0)), right: step(jolt?.right ?? 0) },
    lightbar, player: 1, micLed: world.fault ? 'pulse' : 'off',
    l2: { mode: 'off' },
    r2: world.malfunction ? { mode: 'vibration', start: 0.05, amplitude: step(0.2 * world.malfunction), frequency: 12 } : { mode: 'off' },
  };
}
