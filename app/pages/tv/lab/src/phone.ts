// Phones: what each phone in the lab senses, as it reports it. No picture ever reaches the TV, only names and numbers.
import type { PhoneReport } from '#shared/lab.ts';
import type { Seat } from '#shared/protocol.ts';
import { el, type Experiment } from './kit.ts';

type Card = { root: HTMLElement; tilt: HTMLElement; horizon: HTMLElement; pad: HTMLElement; finger: HTMLElement; camera: HTMLElement; swatch: HTMLElement; delay: HTMLElement };

export function phoneExperiment(): Experiment {
  const root = el('section', 'experiment');
  const cards = el('div', 'cards');
  const hint = el('p', 'how', 'Open the phone page on a phone; it shows the lab while this experiment is open. The Dev lab page can make the phones vibrate.');
  root.append(cards, hint);
  const known = new Map<string, Card>();

  function card(seat: Seat | null): Card {
    const key = seat ?? 'phone';
    const found = known.get(key);
    if (found) return found;
    const made: Card = {
      root: el('article', 'card'), tilt: el('p', '', 'Tilt: not shown yet'), horizon: el('div', 'horizon'), pad: el('div', 'pad'),
      finger: el('span', 'finger'), camera: el('p', '', 'Camera: off'), swatch: el('span', 'swatch'), delay: el('p', '', 'Delay: not timed yet'),
    };
    made.horizon.append(el('span'));
    made.pad.append(made.finger);
    made.finger.hidden = true;
    made.camera.prepend(made.swatch);
    made.root.append(el('h2', '', seat ? `Phone at the ${seat} seat` : 'Phone'), made.tilt, made.horizon, made.pad, made.camera, made.delay);
    known.set(key, made);
    cards.append(made.root);
    return made;
  }

  function show(seat: Seat | null, report: PhoneReport) {
    const c = card(seat);
    switch (report.kind) {
      case 'tilt':
        c.tilt.textContent = `Tilt: sideways ${report.sideways.toFixed(0)}°, forwards ${report.forwards.toFixed(0)}°`;
        c.horizon.style.transform = `rotate(${-report.sideways}deg) translateY(${report.forwards}%)`;
        return;
      case 'touch':
        c.finger.hidden = report.fingers === 0;
        c.finger.style.left = `${report.x * 100}%`;
        c.finger.style.top = `${report.y * 100}%`;
        c.finger.textContent = report.fingers > 1 ? String(report.fingers) : '';
        return;
      case 'colour':
        c.swatch.style.background = `rgb(${report.rgb.join(', ')})`;
        c.camera.lastChild!.textContent = ` Camera sees ${report.colour ?? 'no part colour'} (rgb ${report.rgb.join(', ')})`;
        return;
      case 'object':
        c.swatch.style.background = 'transparent';
        c.camera.lastChild!.textContent = report.label
          ? ` Camera sees ${report.label}, ${Math.round(report.score * 100)}% sure${report.object ? '' : ' (not one the games ask for)'}`
          : ' Camera sees nothing it knows';
        return;
      case 'delay':
        c.delay.textContent = `Delay: ${report.ms} ms to the Pi and back`;
        return;
      case 'ping': return;
    }
  }

  return {
    root,
    event(event) {
      if (event.source === 'phone') show(event.seat, event.report);
    },
  };
}
