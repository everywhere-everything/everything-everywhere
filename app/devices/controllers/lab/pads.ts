// The controllers experiment: every controller the TV can see, live, showing what the Dev lab page set.
import { drawPads, type PadCard } from './controllers.ts';
import { el, fit, readColours, type Context, type Experiment } from '../../../pages/tv/lab/src/kit.ts';

// A DualSense opened over WebHID also shows up as a gamepad; it is drawn once, with its own features.
const DUALSENSE_GAMEPAD = /dualsense|wireless controller|054c/i;
// Plain gamepads rumble through the Gamepad API in short pulses, renewed while the Dev lab page asks for it.
const RUMBLE_MS = 150;

export function gamepadCards(context: Context): PadCard[] {
  const all = navigator.getGamepads?.().filter(pad => pad !== null) ?? [];
  return all
    .filter(pad => !(context.pads.pads.length && DUALSENSE_GAMEPAD.test(pad.id)))
    .map(pad => ({ kind: 'gamepad', name: pad.id, axes: pad.axes, buttons: pad.buttons.map(button => button.value), rumble: pad.vibrationActuator ? 'yes' : 'no' }));
}

export function controllersExperiment(context: Context): Experiment {
  const root = el('section', 'experiment');
  const canvas = el('canvas');
  canvas.setAttribute('aria-label', 'Every controller the TV can see, live');
  const empty = el('p', 'empty', 'No controllers yet. Plug one into the Pi or press a button on it.');
  const connect = el('button', 'connect', 'Connect PS5 controllers');
  connect.addEventListener('click', () => void context.pads.request());
  root.append(canvas, empty, connect);
  const ctx = canvas.getContext('2d')!;
  let rumbleAt = 0;

  function rumble(time: number) {
    const output = context.link.session?.lab?.pad;
    if (!output || time - rumbleAt < RUMBLE_MS) return;
    rumbleAt = time;
    const { left, right } = output.rumble;
    if (!left && !right) return;
    for (const pad of navigator.getGamepads?.() ?? []) {
      if (!pad?.vibrationActuator || (context.pads.pads.length && DUALSENSE_GAMEPAD.test(pad.id))) continue;
      void pad.vibrationActuator.playEffect('dual-rumble', { duration: 200, strongMagnitude: left, weakMagnitude: right }).catch(() => {});
    }
  }

  return {
    root,
    frame(time) {
      const output = context.link.session?.lab?.pad;
      if (!output) return;
      if (!context.preflightActive()) for (const pad of context.pads.pads) pad.set(output);
      rumble(time);
      const { width, height } = fit(canvas);
      const cards: PadCard[] = [
        ...context.pads.pads.map(pad => ({ kind: 'dualsense' as const, name: pad.name, transport: pad.transport, state: pad.state, output })),
        ...gamepadCards(context),
      ];
      drawPads(ctx, width, height, cards, readColours());
      empty.hidden = cards.length > 0;
      connect.hidden = !context.pads.available || context.pads.pads.length > 0;
    },
    leave() {
      if (!context.preflightActive()) for (const pad of context.pads.pads) void pad.quiet();
    },
  };
}
