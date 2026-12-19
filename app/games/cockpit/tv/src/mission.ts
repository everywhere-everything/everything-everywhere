// What the engine needs, in words for the TV: the pilot reads it out to the repairer.
import { colourName, objectName, somethingColour, t, type MessageKey } from '#shared/i18n.ts';
import { FAULT_REPAIRS } from '#games/cockpit/casting.ts';
import { isPhrase } from '#shared/phrases.ts';
import type { CockpitKit } from '#shared/protocol.ts';
import type { DeviceKind } from '#devices/capabilities.ts';
import type { Fault } from './world.ts';

export function missionText(fault: Fault | null): string {
  if (!fault) return t('mission.none');
  const colour = colourName(fault.colour);
  switch (fault.kind) {
    case 'loose': return t('mission.loose', { colour });
    case 'worn': return t('mission.worn', { colour, something: somethingColour(fault.hunt) });
    case 'fetch': return t('mission.fetch', { colour, object: objectName(fault.object) });
    case 'pressure': return t('mission.pressure', { colour });
  }
}

// The narrator's sentence for doing this fault's repair with the device cast for it, if there is one.
export function useLine(fault: Fault['kind'], kit: CockpitKit | undefined): string | null {
  const device = kit?.[FAULT_REPAIRS[fault]];
  const id = device ? `cockpit-use-${FAULT_REPAIRS[fault]}-${device}` : null;
  return id && isPhrase(id) ? id : null;
}

// Devices whose four buttons are coloured, not numbered: the step says which colour is which digit.
const COLOURED_KEYS: DeviceKind[] = ['pico-panel', 'stream-deck', 'dualsense', 'gamepad'];

// The next thing to do, with the one device cast for it: "Engineer: tap the code on the phone".
// Null without a fault, or when no server has cast the kit.
export function missionStep(fault: Fault | null, kit: CockpitKit | undefined, who: string): string | null {
  if (!fault || !kit) return null;
  const device = kit[FAULT_REPAIRS[fault.kind]];
  if (device === 'parent') return t('mission.step.parent');
  if (device === null) return t('mission.step.nobody');
  const words = { who, device: t(`device.${device}` as MessageKey), colour: colourName(fault.colour) };
  switch (fault.kind) {
    case 'loose': return t(COLOURED_KEYS.includes(device) ? 'mission.step.codeColours' : 'mission.step.code', words);
    case 'worn': return t('mission.step.part', { ...words, something: somethingColour(fault.hunt) });
    case 'fetch': return t('mission.step.object', { ...words, object: objectName(fault.object) });
    case 'pressure': return t('mission.step.dial', words);
  }
}
