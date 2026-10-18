// What the phones and the Pico panel see of the engine, built from the world. The pressure target is never in it.
import { closeness, fuseLeft, secondsLeft, type World, type WorldEvent } from './world.ts';
import type { CockpitView, RepairOutcome } from '#shared/protocol.ts';

// The latest repair attempt, numbered so a phone can tell a new attempt from the same one again.
export type LastRepair = { n: number; outcome: RepairOutcome } | null;

export function noteRepair(last: LastRepair, event: WorldEvent): LastRepair {
  const outcome = event.kind === 'fixed' ? 'fixed' : event.kind === 'code' ? (event.outcome === 'right' ? 'progress' : 'wrong') : event.kind === 'no-effect' ? 'nothing' : null;
  return outcome ? { n: (last?.n ?? 0) + 1, outcome } : last;
}

export function cockpitView(world: World, waiting: boolean, repair: LastRepair, best: number): CockpitView {
  const close = closeness(world);
  return {
    state: waiting ? 'waiting' : world.flight === 'docked' ? 'landed' : world.flight === 'crashed' ? 'crashed' : 'flying',
    fault: world.fault ? {
      kind: world.fault.kind, colour: world.fault.colour,
      ...(world.fault.kind === 'fetch' ? { object: world.fault.object } : {}),
      ...(world.fault.kind === 'loose' ? { code: world.fault.code, entered: world.fault.entered } : {}),
      ...(world.fault.kind === 'worn' ? { hunt: world.fault.hunt } : {}),
    } : null,
    fuse: fuseLeft(world) === null ? null : Math.ceil(fuseLeft(world)!),
    wreck: world.wreck,
    closeness: close === null ? null : Math.round(close * 20) / 20,
    malfunction: world.malfunction, dial: Math.round(world.dial * 100) / 100,
    repair,
    rings: world.collected, secondsLeft: secondsLeft(world), best: Math.max(best, world.collected),
  };
}
