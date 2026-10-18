// Casting a game's roles onto the devices a family has: each need goes to the best device available,
// falling back to the parent where a person can stand in. The same answer drives what the director shows
// and how devices behave (such as the Stream Deck becoming a colour panel).
import { DEVICE_KINDS, MANIFESTS } from './capabilities.ts';
import type { Capability, Connected, DeviceKind, Inventory } from './capabilities.ts';
import type { CockpitKit, FaultKind, RepairAction } from './protocol.ts';

export type Need = { capability: Capability; required: 'required' | 'optional'; why: string };
export type Role = { id: string; name: string; needs: Need[] };
export type Bound = { role: string; capability: Capability; required: Need['required']; kind: DeviceKind | null; quality: number; notes: string; why: string };

// Devices more than one role can use at once: one keyboard splits in halves, the parent helps everyone.
const SHARED: DeviceKind[] = ['keyboard', 'parent', 'tv', 'pi', 'wiim'];

// What can be used now: live devices, plus the ones the family has declared that the platform cannot see
// (a keyboard plugged into the TV's Pi). The parent counts once a director page is open.
export function available(inventory: Inventory | undefined, connected: Connected): Connected {
  const result: Connected = { ...connected };
  for (const item of inventory?.items ?? []) {
    if (MANIFESTS[item.kind].detected === 'declared' && item.count > 0) result[item.kind] = Math.max(result[item.kind] ?? 0, item.count);
  }
  return result;
}

export function bind(roles: Role[], devices: Connected): Bound[] {
  const left: Connected = { ...devices };
  const held = new Map<string, Set<DeviceKind>>();
  const result = new Map<Need, Bound>();
  // Required needs are cast first, so something nice to have never takes a device another player needs.
  const order = (['required', 'optional'] as const).flatMap(required => roles.flatMap(role => role.needs.filter(need => need.required === required).map(need => ({ role, need }))));
  for (const { role, need } of order) {
    const mine = held.get(role.id) ?? new Set<DeviceKind>();
    held.set(role.id, mine);
    let best: { kind: DeviceKind; score: number; quality: number; notes: string } | undefined;
    for (const kind of DEVICE_KINDS) {
      const offer = MANIFESTS[kind].offers.find(item => item.capability === need.capability);
      const usable = mine.has(kind) || SHARED.includes(kind) ? (devices[kind] ?? 0) > 0 : (left[kind] ?? 0) > 0;
      if (!offer || !usable) continue;
      // A device the role already holds wins a tie: one phone or controller per player where possible.
      const score = offer.quality + (mine.has(kind) ? 0.5 : 0);
      if (!best || score > best.score) best = { kind, score, quality: offer.quality, notes: offer.notes ?? '' };
    }
    if (best && !mine.has(best.kind) && !SHARED.includes(best.kind)) left[best.kind] = (left[best.kind] ?? 1) - 1;
    if (best) mine.add(best.kind);
    result.set(need, { role: role.id, capability: need.capability, required: need.required, kind: best?.kind ?? null, quality: best?.quality ?? 0, notes: best?.notes ?? '', why: need.why });
  }
  return roles.flatMap(role => role.needs.map(need => result.get(need)!));
}

// The cockpit's two players and what each must be able to do.
export const COCKPIT_ROLES: Role[] = [
  {
    id: 'pilot', name: 'Pilot', needs: [
      { capability: 'steer2d', required: 'required', why: 'fly through the rings' },
      { capability: 'haptic', required: 'optional', why: 'feel the engine shake' },
      { capability: 'private-screen', required: 'optional', why: 'read what to tell the engineer' },
    ],
  },
  {
    id: 'repairer', name: 'Engineer', needs: [
      { capability: 'pick-colour', required: 'required', why: 'enter a reset code (keys 1 to 4)' },
      { capability: 'dial', required: 'required', why: 'set the pressure' },
      { capability: 'sense-colour', required: 'required', why: 'fit a new part' },
      { capability: 'sense-object', required: 'required', why: 'show an object to the camera' },
    ],
  },
];

// A plan that leaves out a kind of breakdown also drops what it needs: no worn parts and no objects to fetch, no camera.
const FAULT_NEEDS: Record<string, Capability> = { loose: 'pick-colour', pressure: 'dial', worn: 'sense-colour', fetch: 'sense-object' };
export function cockpitRoles(faults?: unknown): Role[] {
  if (!Array.isArray(faults)) return COCKPIT_ROLES;
  const dropped = Object.entries(FAULT_NEEDS).filter(([fault]) => !faults.includes(fault)).map(([, capability]) => capability);
  return COCKPIT_ROLES.map(role => ({ ...role, needs: role.needs.filter(need => role.id !== 'repairer' || !dropped.includes(need.capability)) }));
}

export function bindCockpit(inventory: Inventory | undefined, connected: Connected, faults?: unknown): Bound[] {
  return bind(cockpitRoles(faults), available(inventory, connected));
}

// Each kind of repair is done with one device only, so nobody wonders which control counts.
const REPAIR_NEEDS: Record<RepairAction['kind'], Capability> = { tighten: 'pick-colour', dial: 'dial', part: 'sense-colour', object: 'sense-object' };
export function cockpitKit(bound: Bound[]): CockpitKit {
  const kindFor = (capability: Capability) => bound.find(item => item.role === 'repairer' && item.capability === capability)?.kind ?? null;
  return { tighten: kindFor(REPAIR_NEEDS.tighten), dial: kindFor(REPAIR_NEEDS.dial), part: kindFor(REPAIR_NEEDS.part), object: kindFor(REPAIR_NEEDS.object) };
}

// The kind of repair each fault asks for.
export const FAULT_REPAIRS: Record<FaultKind, RepairAction['kind']> = { loose: 'tighten', worn: 'part', fetch: 'object', pressure: 'dial' };

// The parent at the director can always step in. The keyboard on the TV covers a repair no device was cast for.
export function accepts(kit: CockpitKit, kind: RepairAction['kind'], device: DeviceKind): boolean {
  return device === 'parent' || kit[kind] === device || (kit[kind] === null && device === 'keyboard');
}
