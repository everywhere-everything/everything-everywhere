// The Pico button panel: every press as the panel sends it, and its light strip as the Dev lab page sets it.
import { PART_COLOURS } from '#shared/protocol.ts';
import type { Lab } from '#shared/lab.ts';
import { EventLog, el, type Experiment } from '../../../pages/tv/lab/src/kit.ts';

const FLASH_MS = 300;

export function picoExperiment(): Experiment {
  const root = el('section', 'experiment');
  const state = el('p', 'how');
  const buttons = el('div', 'buttons');
  const lit = new Map(PART_COLOURS.map(colour => {
    const button = el('span', `button ${colour}`, colour);
    buttons.append(button);
    return [colour, button] as const;
  }));
  const strip = el('p', 'how');
  const log = new EventLog(8);
  root.append(state, buttons, strip, log.root);
  let presses = 0;

  return {
    root,
    update(lab: Lab) {
      strip.textContent = `Light strip: ${lab.pico.pattern === 'off' ? 'off' : `${lab.pico.pattern} in ${lab.pico.colour}`}; ${lab.pico.buzz} buzzes asked for`;
    },
    status(status) {
      state.textContent = status.devices.panels ? 'The panel is connected' : 'No panel connected: it joins the home Wi-Fi when switched on';
    },
    event(event) {
      if (event.source !== 'pico-panel') return;
      presses++;
      const button = lit.get(event.colour)!;
      button.classList.add('pressed');
      setTimeout(() => button.classList.remove('pressed'), FLASH_MS);
      log.add(`${event.colour} pressed (${presses} presses)`);
    },
  };
}
