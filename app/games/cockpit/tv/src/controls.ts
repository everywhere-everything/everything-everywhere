// The pilot's DualSense: the stick flies, and the controller shows and feels the engine's state.
import { MAX_UNREST, unrest } from './world.ts';
import type { DualSenseOutput, DualSenseState } from '#devices/controllers/dualsense.ts';
import type { PartColour, RepairAction } from '#shared/protocol.ts';
import { QUIET_OUTPUT } from '#devices/controllers/dualsense.ts';
import type { World, WorldEvent } from './world.ts';

const DEADZONE = 0.12;

// The second controller as the repairer's kit: the face buttons are the four colours (as on a PlayStation:
// △ green, ○ red, ✕ blue, □ yellow), holding R1 fits a new part of that colour, and L2 is the pressure dial.
export const FACE_COLOURS = { triangle: 'green', circle: 'red', cross: 'blue', square: 'yellow' } as const;

export function repairFrom(state: DualSenseState, previous: DualSenseState | undefined, lastDial: number | null): { actions: RepairAction[]; dial: number | null } {
  const actions: RepairAction[] = [];
  for (const [button, colour] of Object.entries(FACE_COLOURS) as [keyof typeof FACE_COLOURS, PartColour][]) {
    if (state.buttons[button] && !previous?.buttons[button]) actions.push({ kind: state.buttons.r1 ? 'part' : 'tighten', colour });
  }
  // The dial moves only once L2 is touched, and only by steps worth sending.
  const level = Math.round(state.l2 * 50) / 50;
  const touched = lastDial !== null || level > 0.02;
  if (touched && level !== lastDial) {
    actions.push({ kind: 'dial', level });
    return { actions, dial: level };
  }
  return { actions, dial: lastDial };
}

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
    if (event.kind === 'crash') jolt = { until: now + 900, left: 1, right: 1 };
    if (event.kind === 'worse') jolt = { until: now + 400, left: 0.8, right: 0.3 };
    if (event.kind === 'fault') jolt = { until: now + 250, left: 0.5, right: 0 };
    if (event.kind === 'fixed') jolt = { until: now + 150, left: 0, right: 0.5 };
    if (event.kind === 'ring') jolt = { until: now + 90, left: 0, right: 0.35 };
  }
  return jolt;
}

const step = (value: number, size = 0.1) => Number((Math.round(value / size) * size).toFixed(2));

// A controller is the pilot's, the repairer's kit (a second controller), or resting.
export type PadRole = 'pilot' | 'repair' | 'resting';

export function outputFor(world: World, role: PadRole, now: number, jolt: Jolt | undefined): DualSenseOutput {
  if (role === 'resting') return { ...QUIET_OUTPUT, player: 2, lightbar: { r: 30, g: 30, b: 40 } };
  const m = unrest(world) / MAX_UNREST;
  const blink = Math.floor(now / 250) % 2 === 0;
  // Green when all is well, amber while something is broken, flashing red while malfunctioning.
  const lightbar = world.malfunction > 0
    ? (blink ? { r: 255, g: 40, b: 20 } : { r: 60, g: 0, b: 0 })
    : world.fault ? { r: 255, g: 150, b: 0 } : { r: 60, g: 200, b: 80 };
  // A rough engine grumbles in the hands; the stick's trigger shudders with it.
  const grumble = m * (0.25 + 0.15 * Math.sin(now / 90));
  // The repair kit shows the engine on its light bar and feels the engine getting worse, but not the flight.
  if (role === 'repair') {
    return {
      rumble: { left: step(jolt?.left ?? 0), right: step(jolt?.right ?? 0) }, lightbar, player: 2, micLed: world.fault ? 'pulse' : 'off',
      l2: { mode: 'resistance', start: 0, force: 0.2 }, r2: { mode: 'off' },
    };
  }
  return {
    rumble: { left: step(Math.max(grumble, jolt?.left ?? 0)), right: step(jolt?.right ?? 0) },
    lightbar, player: 1, micLed: world.fault ? 'pulse' : 'off',
    l2: { mode: 'off' },
    r2: world.malfunction ? { mode: 'vibration', start: 0.05, amplitude: step(0.2 * Math.ceil(m * 3)), frequency: 12 } : { mode: 'off' },
  };
}
