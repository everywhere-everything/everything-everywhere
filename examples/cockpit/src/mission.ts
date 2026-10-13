// What the engine needs, in words for the TV: the pilot reads it out to the repairer.
import { colourName, objectName, t } from '../../../shared/i18n.ts';
import type { Fault } from './world.ts';

export function missionText(fault: Fault | null): string {
  if (!fault) return t('mission.none');
  const colour = colourName(fault.colour);
  switch (fault.kind) {
    case 'loose': return t('mission.loose', { colour, turns: fault.turnsLeft });
    case 'worn': return t('mission.worn', { colour });
    case 'fetch': return t('mission.fetch', { colour, object: objectName(fault.object) });
    case 'pressure': return t('mission.pressure', { colour });
  }
}
