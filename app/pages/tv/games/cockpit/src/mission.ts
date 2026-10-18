// What the engine needs, in words for the TV: the pilot reads it out to the repairer.
import { colourName, objectName, t, type MessageKey } from '#shared/i18n.ts';
import { FAULT_REPAIRS } from '#shared/binding.ts';
import type { CockpitKit } from '#shared/protocol.ts';
import type { Fault } from './world.ts';

export function missionText(fault: Fault | null): string {
  if (!fault) return t('mission.none');
  const colour = colourName(fault.colour);
  switch (fault.kind) {
    case 'loose': return t('mission.loose', { colour });
    case 'worn': return t('mission.worn', { colour });
    case 'fetch': return t('mission.fetch', { colour, object: objectName(fault.object) });
    case 'pressure': return t('mission.pressure', { colour });
  }
}

// The next thing to do, with the one device cast for it: "Engineer: press red on the button panel, 2 more times".
// Null without a fault, or when no server has cast the kit.
export function missionStep(fault: Fault | null, kit: CockpitKit | undefined, who: string): string | null {
  if (!fault || !kit) return null;
  const device = kit[FAULT_REPAIRS[fault.kind]];
  if (device === 'parent') return t('mission.step.parent');
  if (device === null) return t('mission.step.nobody');
  const words = { who, device: t(`device.${device}` as MessageKey), colour: colourName(fault.colour) };
  switch (fault.kind) {
    case 'loose': return fault.turnsLeft === 1 ? t('mission.step.tightenLast', words) : t('mission.step.tighten', { ...words, turns: fault.turnsLeft });
    case 'worn': return t('mission.step.part', words);
    case 'fetch': return t('mission.step.object', { ...words, object: objectName(fault.object) });
    case 'pressure': return t('mission.step.dial', words);
  }
}
