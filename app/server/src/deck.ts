import type { Command, DeckStatus, Session } from '#shared/protocol.ts';
import { drawIcon } from './deck-icons.ts';
import { deckLayout } from './deck-layout.ts';

// `colourPanel` says whether the cockpit's deck is the repairer's colour panel right now.
// `stepMs` says how long the preflight's current step has been showing.
// `onLabPress` hears each key pressed while the lab tries the deck, by its place from the top left.
type Options = {
  session: () => Session; apply: (command: Command) => void; onChange: () => void; colourPanel?: () => boolean; stepMs?: () => number;
  onLabPress?: (key: number) => void;
};
export type Deck = { status: () => DeckStatus; render: () => void; close: () => Promise<void> };

const SCAN_MS = 3000;
const BRIGHTNESS = 70;

// Finds a Stream Deck, keeps its keys in step with the session and turns presses into commands.
// The library and its native HID addon load lazily, so the server still runs where they are unavailable.
export async function startDeck({ session, apply, onChange, colourPanel = () => false, stepMs = () => 0, onLabPress = () => {} }: Options): Promise<Deck> {
  let library: typeof import('@elgato-stream-deck/node');
  try {
    library = await import('@elgato-stream-deck/node');
  } catch {
    return { status: () => null, render: () => {}, close: async () => {} };
  }
  type Device = Awaited<ReturnType<typeof library.openStreamDeck>>;
  let device: Device | undefined;
  let drawn: string[] = [];
  let brightness = BRIGHTNESS;
  let closed = false;

  const buttons = () => (device?.CONTROLS ?? []).filter(control => control.type === 'button' && control.feedbackType === 'lcd');

  async function render() {
    if (!device) return;
    const lab = session().lab;
    const wanted = lab?.experiment === 'stream-deck' ? lab.deck.brightness : BRIGHTNESS;
    if (wanted !== brightness) {
      brightness = wanted;
      await device.setBrightness(wanted).catch(() => {});
    }
    const layout = deckLayout(session(), colourPanel() ? 'colour-panel' : 'controls', stepMs());
    for (const [i, control] of buttons().entries()) {
      if (control.type !== 'button' || control.feedbackType !== 'lcd') continue;
      const icon = layout[i]?.icon ?? { kind: 'blank' as const };
      const key = JSON.stringify(icon);
      if (drawn[i] === key) continue;
      drawn[i] = key;
      await device.fillKeyBuffer(control.index, drawIcon(icon, control.pixelSize.width), { format: 'rgb' }).catch(() => { drawn[i] = ''; });
    }
  }

  async function lost() {
    const old = device;
    device = undefined; drawn = [];
    onChange();
    await old?.close().catch(() => {});
  }

  async function scan() {
    if (closed || device) return;
    try {
      const [found] = await library.listStreamDecks();
      if (!found) return;
      device = await library.openStreamDeck(found.path, { resetToLogoOnClose: true });
      device.on('down', control => {
        if (control.type !== 'button') return;
        const index = buttons().findIndex(item => item.index === control.index);
        if (session().lab?.experiment === 'stream-deck') return onLabPress(index);
        const command = deckLayout(session(), colourPanel() ? 'colour-panel' : 'controls')[index]?.command;
        if (command) apply(command);
      });
      device.on('error', () => void lost());
      await device.clearPanel();
      brightness = BRIGHTNESS;
      await device.setBrightness(BRIGHTNESS);
      onChange();
      await render();
    } catch {
      await lost();
    }
  }

  const timer = setInterval(() => void scan(), SCAN_MS);
  await scan();
  return {
    status: () => (device ? { model: device.PRODUCT_NAME, keys: buttons().length } : null),
    render: () => void render(),
    close: async () => { closed = true; clearInterval(timer); await device?.close().catch(() => {}); },
  };
}
