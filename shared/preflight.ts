// Preflight: at every start a spark in the world's accent colour travels through each device in the room
// before play begins. It is a show for the children and a check for the parent: each device that shows its
// part says so, and Device status lists which answered. It never waits for anyone. See
// docs/proposals/system-check.md.
import type { Connected } from './capabilities.ts';

export const PREFLIGHT_PARTS = ['tv', 'stream-deck', 'pico-panel', 'phone', 'controllers', 'speaker', 'finale'] as const;
export type PreflightPart = typeof PREFLIGHT_PARTS[number];
// The parts that can answer; the finale is everything at once.
export type CheckedPart = Exclude<PreflightPart, 'finale'>;
export type PreflightResult = 'answered' | 'silent';
export type PreflightStep = { part: PreflightPart; ms: number };
// `step` is the index of the step showing now; `results` holds only the devices that take part.
export type Preflight = { steps: PreflightStep[]; step: number; results: Partial<Record<CheckedPart, PreflightResult>> };
// What the director shows after a preflight: `ended` says whether it ran to the end or the parent skipped it.
export type PreflightReport = { at: string; ended: 'finished' | 'skipped'; results: Partial<Record<CheckedPart, PreflightResult>> };

export const PREFLIGHT_LABELS: Record<PreflightPart, string> = {
  tv: 'Screen', 'stream-deck': 'Stream Deck', 'pico-panel': 'Button panel', phone: 'Phones',
  controllers: 'Controllers', speaker: 'Speaker', finale: 'All systems go',
};

const MS: Record<PreflightPart, number> = {
  tv: 4000, 'stream-deck': 2400, 'pico-panel': 2400, phone: 3000, controllers: 0, speaker: 3000, finale: 3500,
};
// Each controller gets its own turn, then a moment for the last one to settle.
export const CONTROLLER_TURN_MS = 1200;
const CONTROLLER_SETTLE_MS = 600;
export const MAX_CONTROLLER_TURNS = 4;

// The route through what is here now. The TV and the finale always run, so a Pi and a TV alone still get a short show.
export function planPreflight(connected: Connected, speaker: 'ready' | 'absent'): PreflightStep[] {
  const controllers = Math.min(MAX_CONTROLLER_TURNS, (connected.dualsense ?? 0) + (connected.gamepad ?? 0));
  const here: Record<PreflightPart, boolean> = {
    tv: true, 'stream-deck': (connected['stream-deck'] ?? 0) > 0, 'pico-panel': (connected['pico-panel'] ?? 0) > 0,
    phone: (connected.phone ?? 0) > 0, controllers: controllers > 0, speaker: speaker === 'ready', finale: true,
  };
  return PREFLIGHT_PARTS.filter(part => here[part]).map(part => ({
    part, ms: part === 'controllers' ? controllers * CONTROLLER_TURN_MS + CONTROLLER_SETTLE_MS : MS[part],
  }));
}

export function startPreflight(steps: PreflightStep[]): Preflight {
  const results: Preflight['results'] = {};
  for (const { part } of steps) if (part !== 'finale') results[part] = 'silent';
  return { steps, step: 0, results };
}

export const currentPart = (preflight: Preflight | null): PreflightPart | undefined => preflight?.steps[preflight.step]?.part;

// A device answers once its turn has come; an answer for a part that is not in this preflight is ignored.
export function answer(preflight: Preflight, part: CheckedPart): Preflight {
  const index = preflight.steps.findIndex(step => step.part === part);
  if (index < 0 || index > preflight.step || preflight.results[part] === 'answered') return preflight;
  return { ...preflight, results: { ...preflight.results, [part]: 'answered' } };
}

// "#rrggbb" as numbers, for devices that take colours as channels.
export function rgb(hex: string): [number, number, number] {
  const value = /^#([0-9a-f]{6})$/i.exec(hex)?.[1] ?? 'ffffff';
  return [0, 2, 4].map(i => parseInt(value.slice(i, i + 2), 16)) as [number, number, number];
}
