// The Stream Deck: its keys as the Dev lab page set them, lighting up as they are pressed on the deck.
import type { DeckKey, Lab } from '#shared/lab.ts';
import { EventLog, el, type Experiment } from '../../../pages/tv/lab/src/kit.ts';

const FLASH_MS = 300;
// A Mini's keys until the deck says how many it has.
const USUAL_KEYS = 6;
const PICTURE_WORDS: Record<string, string> = { rocket: 'rocket', jar: 'jar', box: 'music box', flag: 'flag' };

export function deckExperiment(): Experiment {
  const root = el('section', 'experiment');
  const state = el('p', 'how');
  const grid = el('div', 'deck-keys');
  const log = new EventLog(8);
  root.append(state, grid, log.root);
  let keys: DeckKey[] = [];
  let count = USUAL_KEYS;
  let model = '';

  function draw() {
    const columns = count <= 6 ? 3 : count <= 15 ? 5 : 8;
    grid.style.gridTemplateColumns = `repeat(${columns}, 1fr)`;
    grid.replaceChildren(...keys.slice(0, count).map((key, i) => {
      const cell = el('span', 'deck-key', key.kind === 'picture' ? PICTURE_WORDS[key.picture] ?? key.picture : key.kind === 'fill' ? '' : String(i + 1));
      if (key.kind === 'fill') cell.style.background = key.colour;
      return cell;
    }));
  }

  return {
    root,
    update(lab: Lab) {
      keys = lab.deck.keys;
      draw();
    },
    status(status) {
      const next = status.deck?.keys ?? USUAL_KEYS;
      model = status.deck?.model ?? '';
      state.textContent = status.deck ? `${model}, ${next} keys` : 'No Stream Deck plugged into the Pi';
      if (next !== count) { count = next; draw(); }
    },
    event(event) {
      if (event.source !== 'stream-deck') return;
      const cell = grid.children[event.key];
      cell?.classList.add('pressed');
      setTimeout(() => cell?.classList.remove('pressed'), FLASH_MS);
      log.add(`Key ${event.key + 1} pressed`);
    },
  };
}
