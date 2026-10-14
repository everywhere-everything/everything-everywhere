// The parent stand-in: the TV asks the room to show something, as a game does when no camera can look, and the
// parent confirms on the Dev lab page. The TV shows the answer and how long it took.
import type { Lab, ParentAsk } from '#shared/lab.ts';
import { el, type Experiment } from './kit.ts';

export function parentExperiment(): Experiment {
  const root = el('section', 'experiment');
  const ask = el('p', 'said', 'Waiting for the Dev lab page to ask for something');
  const answer = el('p', 'how');
  root.append(ask, answer);
  let shown = 0;

  const what = (item: ParentAsk) => (item.kind === 'colour' ? `something ${item.colour}` : `a ${item.object.replace('-', ' ')}`);

  return {
    root,
    update(lab: Lab) {
      const item = lab.ask;
      if (!item) return;
      if (item.n !== shown) {
        shown = item.n;
        ask.textContent = `Show ${what(item)}!`;
        answer.textContent = 'The parent says whether it is right';
      }
      if (item.answer === 'waiting') return;
      answer.textContent = item.answer === 'yes' ? 'The parent says yes' : 'The parent says not quite';
    },
    event(event) {
      if (event.source === 'parent') answer.textContent += `, after ${(event.ms / 1000).toFixed(1)} s`;
    },
  };
}
