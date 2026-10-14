// The printer and scanner: the page layout the Dev lab page chose, as it will print, and the latest scan. A scan is
// shown from the Pi's memory and is discarded unless a parent keeps it on the Dev lab page.
import type { Lab } from '#shared/lab.ts';
import type { Session } from '#shared/protocol.ts';
import { drawPage } from '../../../director/src/paper-page.ts';
import { el, type Experiment } from './kit.ts';

export function paperExperiment(): Experiment {
  const root = el('section', 'experiment paper');
  const page = el('figure', 'sheet');
  const pageCaption = el('figcaption');
  const scan = el('figure', 'sheet');
  const scanImage = el('img');
  const scanCaption = el('figcaption', '', 'No scan yet');
  scanImage.alt = 'The latest scan';
  scanImage.hidden = true;
  scan.append(scanImage, scanCaption);
  root.append(page, scan);
  let drawn = '';
  let scanState = '';

  return {
    root,
    update(lab: Lab, session: Session) {
      const key = `${lab.page}:${session.world.id}`;
      if (key === drawn) return;
      drawn = key;
      const canvas = drawPage(lab.page, session.world);
      pageCaption.textContent = `${{ test: 'Test page', drawing: 'Drawing sheet', cards: 'Cards to cut out' }[lab.page]}, as it will print`;
      page.replaceChildren(canvas, pageCaption);
    },
    status(status) {
      const { scanner, printer, scan: state } = status.paper;
      if (state === scanState) return;
      scanState = state;
      scanImage.hidden = state !== 'ready';
      if (state === 'ready') scanImage.src = `/paper/scan.jpg?at=${Date.now()}`;
      scanCaption.textContent = !scanner ? 'No scanner chosen: find one on the setup page'
        : state === 'scanning' ? 'Scanning…' : state === 'ready' ? 'The latest scan, kept only if a parent says so'
        : state === 'failed' ? 'The scan failed' : `Put a page on ${scanner.name} and scan from the Dev lab page`;
      pageCaption.dataset.printer = printer?.name ?? '';
    },
  };
}
