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
