// Casts the cockpit's pilot and engineer onto the family's devices, and decides which device counts for each
// kind of repair, so the TV, the phones, the director and the server agree on who fixes what.
import { available, bind, type Bound, type Role } from '#devices/binding.ts';
import type { Capability, Connected, DeviceKind, Inventory } from '#devices/capabilities.ts';
import type { CockpitKit, FaultKind, RepairAction } from '#shared/protocol.ts';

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
