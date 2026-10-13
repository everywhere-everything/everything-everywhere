// Turns each DualSense's motion into a net position, and the world back into what the controller shows and feels.
import { WIDTH, HEIGHT, type World, type NetInput, type WorldEvent } from './world.ts';
import { FIREFLY_COLOURS_CSS, PLAYER_COLOURS } from './render.ts';
import type { DualSenseOutput, DualSenseState } from '../../../shared/dualsense.ts';
import type { FireflyDirection } from '../../../shared/protocol.ts';

// Pixels the net moves per degree the controller turns. Signs map turning left/up to moving left/up;
// both were chosen from the report layout and still need confirming with a controller in hand.
export const AIM = { pixelsPerDegree: 14, yawSign: 1, pitchSign: 1, stickSpeed: 700 };
// A flick: the controller spinning faster than this (°/s), or jerked harder than this beyond gravity (g).
const FLICK = { spin: 260, jerk: 0.9 };

export type Aim = { x: number; y: number; touch: { x: number; y: number } | null; catchHeld: boolean };
export const centredAim = (): Aim => ({ x: WIDTH / 2, y: HEIGHT / 2, touch: null, catchHeld: false });

export function aimFrom(aim: Aim, state: DualSenseState, seconds: number): { aim: Aim; input: NetInput } {
  let { x, y } = aim;
  // Turning the controller steers: yaw moves sideways, pitch moves up and down.
  x -= AIM.yawSign * state.gyro.y * AIM.pixelsPerDegree * seconds;
  y -= AIM.pitchSign * state.gyro.x * AIM.pixelsPerDegree * seconds;
  // The left stick also steers, for players who would rather not wave.
  const deadzone = (v: number) => (Math.abs(v) < 0.15 ? 0 : v);
  x += deadzone(state.left.x) * AIM.stickSpeed * seconds;
  y += deadzone(state.left.y) * AIM.stickSpeed * seconds;
  // Dragging a finger across the touchpad moves the net like a laptop touchpad.
  const finger = state.touches[0] ?? null;
  if (finger && aim.touch) {
    x += (finger.x - aim.touch.x) * WIDTH;
    y += (finger.y - aim.touch.y) * HEIGHT;
  }
  // Clicking the touchpad brings a drifting net back to the middle.
  if (state.buttons.touchpad) { x = WIDTH / 2; y = HEIGHT / 2; }
  x = Math.max(0, Math.min(WIDTH, x));
  y = Math.max(0, Math.min(HEIGHT, y));
  const spin = Math.hypot(state.gyro.x, state.gyro.y, state.gyro.z);
  const jerk = Math.abs(Math.hypot(state.accel.x, state.accel.y, state.accel.z) - 1);
  const catchHeld = state.buttons.cross || state.buttons.r2 || state.r2 > 0.6;
  // A press counts once; a flick counts while it lasts.
  const swish = (catchHeld && !aim.catchHeld) || spin > FLICK.spin || jerk > FLICK.jerk;
  return { aim: { x, y, touch: finger ? { x: finger.x, y: finger.y } : null, catchHeld }, input: { x, y, swish } };
}

export type Feeling = { until: number; left: number; right: number };

const hex = (css: string) => ({ r: parseInt(css.slice(1, 3), 16), g: parseInt(css.slice(3, 5), 16), b: parseInt(css.slice(5, 7), 16) });
const mix = (a: { r: number; g: number; b: number }, b: typeof a, t: number) => ({
  r: Math.round(a.r + (b.r - a.r) * t), g: Math.round(a.g + (b.g - a.g) * t), b: Math.round(a.b + (b.b - a.b) * t),
});
const step = (value: number, size = 0.1) => Number((Math.round(value / size) * size).toFixed(2));

// Short rumbles for what just happened to this player.
export function feelingsFor(events: WorldEvent[], player: string, now: number, previous: Feeling | undefined): Feeling | undefined {
  let feeling = previous && previous.until > now ? previous : undefined;
  for (const event of events) {
    if (event.kind === 'catch' && event.player === player) feeling = { until: now + 150, left: 0.7, right: 0.3 };
    if (event.kind === 'wrong-colour' && event.player === player) feeling = { until: now + 200, left: 0, right: 0.6 };
    if (event.kind === 'hoot') feeling = { until: now + 450, left: 1, right: 0 };
    if (event.kind === 'won') feeling = { until: now + 700, left: 0.6, right: 0.6 };
  }
  return feeling;
}

export function outputFor(world: World, direction: FireflyDirection, slot: number, player: string, now: number, feeling: Feeling | undefined): DualSenseOutput {
  const net = world.nets[player];
  const own = hex(PLAYER_COLOURS[slot]);
  // The light bar glows the colour just caught, then settles back to the player's own colour, dimmed.
  const sinceCatch = net && net.lastCatch ? (world.tick - net.lastCatchTick) / 120 : Infinity;
  const lightbar = net?.lastCatch && sinceCatch < 1.5
    ? mix(hex(FIREFLY_COLOURS_CSS[net.lastCatch]), mix(own, { r: 0, g: 0, b: 0 }, 0.6), sinceCatch / 1.5)
    : mix(own, { r: 0, g: 0, b: 0 }, 0.6);
  // A gentle buzz grows as the net nears a firefly.
  let nearest = Infinity;
  if (net) for (const f of world.fireflies) if (!f.escaping) nearest = Math.min(nearest, Math.hypot(f.x - net.x, f.y - net.y));
  const near = direction.owl ? 0 : Math.max(0, 1 - nearest / 160) ** 2 * 0.35;
  const fill = world.jar.length / world.settings.goal;
  return {
    rumble: { left: step(feeling?.left ?? 0), right: step(Math.max(near, feeling?.right ?? 0)) },
    lightbar,
    player: slot + 1,
    // The mute light pulses while the owl watches: freeze!
    micLed: direction.owl ? 'pulse' : 'off',
    // The catch trigger gets heavier as the jar fills.
    r2: fill > 0 ? { mode: 'resistance', start: 0.15, force: step(0.2 + fill * 0.8) } : { mode: 'off' },
    // Rain patters on the left trigger.
    l2: direction.rain ? { mode: 'vibration', start: 0.05, amplitude: 0.3, frequency: 18 } : { mode: 'off' },
  };
}
