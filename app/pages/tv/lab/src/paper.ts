// The printer and the scanner, each its own experiment. The printer's page is shown as it will print; a scan is
// shown from the Pi's memory and is thrown away unless a parent keeps it on the Dev lab page.
import type { Lab } from '#shared/lab.ts';
import type { Session } from '#shared/protocol.ts';
import { drawPage } from '../../../director/src/paper-page.ts';
import { roomOf } from '#shared/i18n.ts';
import { el, type Context, type Experiment } from './kit.ts';

const PAGE_WORDS = { test: 'Test page', drawing: 'Drawing sheet', cards: 'Cards to cut out' } as const;

export function printerExperiment(): Experiment {
  const root = el('section', 'experiment paper');
  const page = el('figure', 'sheet');
  const state = el('p', 'how');
  root.append(page, state);
  let drawn = '';

  return {
    root,
    update(lab: Lab, session: Session) {
      const key = `${lab.page}:${session.world.id}:${roomOf(session.people, 'en')}`;
      if (key === drawn) return;
      drawn = key;
      page.replaceChildren(drawPage(lab.page, session.world, roomOf(session.people, 'en')), el('figcaption', '', `${PAGE_WORDS[lab.page]}, as it will print`));
    },
    status(status) {
      const printer = status.paper.printer;
      state.textContent = printer ? `${printer.name}: ${[printer.state.replace('-', ' '), ...printer.notes].join(', ')}` : 'No printer chosen: find one on the setup page';
    },
  };
}

export function scannerExperiment(context: Context): Experiment {
  const root = el('section', 'experiment paper');
  const scan = el('figure', 'sheet');
  const image = el('img');
  const caption = el('figcaption', '', 'No scan yet');
  image.alt = 'The latest scan';
  image.hidden = true;
  scan.append(image, caption);
  root.append(scan);
  let shown = '';

  return {
    root,
    status(status) {
      const { scanner, scan: state, error } = status.paper;
      if (state === shown) return;
      shown = state;
      image.hidden = state !== 'ready';
      if (state === 'ready') {
        image.src = `/paper/scan.jpg?at=${Date.now()}`;
        context.tell('The scan shows on the TV.');
      }
      if (state === 'failed') context.tell(`The scan failed${error ? `: ${error}` : '.'}`);
      caption.textContent = !scanner ? 'No scanner chosen: find one on the setup page'
        : state === 'scanning' ? 'Scanning…' : state === 'ready' ? 'The latest scan, kept only if a parent says so'
        : state === 'failed' ? 'The scan failed' : `Put a page on ${scanner.name} and scan from the Dev lab page`;
    },
  };
}
