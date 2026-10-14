// Casting a game's roles onto the devices a family has: each need goes to the best device available,
// falling back to the parent where a person can stand in. The same answer drives what the director shows
// and how devices behave (such as the Stream Deck becoming a colour panel).
import { DEVICE_KINDS, MANIFESTS } from './capabilities.ts';
import type { Capability, Connected, DeviceKind, Inventory } from './capabilities.ts';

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
  const result: Bound[] = [];
  for (const role of roles) {
    const mine = held.get(role.id) ?? new Set<DeviceKind>();
    held.set(role.id, mine);
    for (const need of role.needs) {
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
      result.push({ role: role.id, capability: need.capability, required: need.required, kind: best?.kind ?? null, quality: best?.quality ?? 0, notes: best?.notes ?? '', why: need.why });
    }
  }
  return result;
}

// The cockpit's two players and what each must be able to do.
export const COCKPIT_ROLES: Role[] = [
  {
    id: 'pilot', name: 'Pilot', needs: [
      { capability: 'steer2d', required: 'required', why: 'fly through the rings' },
      { capability: 'haptic', required: 'optional', why: 'feel the engine shake' },
      { capability: 'private-screen', required: 'optional', why: 'read what to tell the repairer' },
    ],
  },
  {
    id: 'repairer', name: 'Repairer', needs: [
      { capability: 'pick-colour', required: 'required', why: 'tighten a loose part' },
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
