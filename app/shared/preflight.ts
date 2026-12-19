// Preflight: at the first start of a session the room wakes up in the world's accent colour. Every device that is here shows its
// part at the same moment, then a finale starts the round. It is a show for the children and a check for the
// parent: each device that shows its part says so, and Device status lists which answered. It never waits for
// anyone. See docs/proposals/system-check.md.
import type { Connected } from '#devices/capabilities.ts';

// The devices that can answer.
export const CHECKED_PARTS = ['tv', 'stream-deck', 'music-keyboard', 'pico-panel', 'phone', 'laptop', 'controllers', 'speaker'] as const;
export type CheckedPart = typeof CHECKED_PARTS[number];
export type PreflightPart = CheckedPart | 'finale';
export type PreflightResult = 'answered' | 'silent';
// `together` is every device at once; `finale` is everything again, then the round starts.
export type PreflightStage = 'together' | 'finale';
export type PreflightStep = { part: PreflightStage; ms: number };
// `parts` are the devices taking part; `step` is the index of the step showing now.
export type Preflight = { parts: CheckedPart[]; steps: PreflightStep[]; step: number; results: Partial<Record<CheckedPart, PreflightResult>> };
// What the director shows after a preflight: `ended` says whether it ran to the end or the parent skipped it.
export type PreflightReport = { at: string; ended: 'finished' | 'skipped'; results: Partial<Record<CheckedPart, PreflightResult>> };

export const PREFLIGHT_LABELS: Record<PreflightPart, string> = {
  tv: 'Screen', 'stream-deck': 'Stream Deck', 'music-keyboard': 'Music keyboard', 'pico-panel': 'Button panel', phone: 'Phones', laptop: 'Laptop',
  controllers: 'Controllers', speaker: 'Speaker', finale: 'All systems go',
};

export const TOGETHER_MS = 4500;
export const FINALE_MS = 3500;
// How long a controller's light fills and its motors roll before it settles to a soft glow.
export const CONTROLLER_SHOW_MS = 1200;
export const MAX_CONTROLLERS = 4;

// The devices taking part now. The TV always does, so a Pi and a TV alone still get a short show.
export function planPreflight(connected: Connected, speaker: 'ready' | 'absent'): CheckedPart[] {
  const here: Record<CheckedPart, boolean> = {
    tv: true, 'stream-deck': (connected['stream-deck'] ?? 0) > 0,
    'music-keyboard': (connected['music-keyboard'] ?? 0) > 0, 'pico-panel': (connected['pico-panel'] ?? 0) > 0,
    phone: (connected.phone ?? 0) > 0, laptop: (connected.parent ?? 0) > 0, controllers: (connected.dualsense ?? 0) + (connected.gamepad ?? 0) > 0, speaker: speaker === 'ready',
  };
  return CHECKED_PARTS.filter(part => here[part]);
}

export function startPreflight(parts: CheckedPart[]): Preflight {
  const results: Preflight['results'] = {};
  for (const part of parts) results[part] = 'silent';
  return { parts, steps: [{ part: 'together', ms: TOGETHER_MS }, { part: 'finale', ms: FINALE_MS }], step: 0, results };
}

// The preflight runs at the first start, again once a new device has joined, and again after a long break
// (a new evening). Other starts go straight into the round, whether the last preflight finished or was skipped.
export const PREFLIGHT_AGAIN_AFTER_MS = 4 * 60 * 60 * 1000;
export type PreflightNeed = 'due' | 'not-due';
export function preflightNeed(last: PreflightReport | null, parts: CheckedPart[], now: number): PreflightNeed {
  if (!last || now - Date.parse(last.at) >= PREFLIGHT_AGAIN_AFTER_MS) return 'due';
  return parts.some(part => !(part in last.results)) ? 'due' : 'not-due';
}

export const currentPart = (preflight: Preflight | null): PreflightStage | undefined => preflight?.steps[preflight.step]?.part;

// A device that takes part answers once it has shown its part; an answer from any other device is ignored.
export function answer(preflight: Preflight, part: CheckedPart): Preflight {
  if (!preflight.parts.includes(part) || preflight.results[part] === 'answered') return preflight;
  return { ...preflight, results: { ...preflight.results, [part]: 'answered' } };
}

// "#rrggbb" as numbers, for devices that take colours as channels.
export function rgb(hex: string): [number, number, number] {
  const value = /^#([0-9a-f]{6})$/i.exec(hex)?.[1] ?? 'ffffff';
  return [0, 2, 4].map(i => parseInt(value.slice(i, i + 2), 16)) as [number, number, number];
}
