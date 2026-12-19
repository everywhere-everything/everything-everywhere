// Keyboard and mouse: every key the TV's browser receives, with the keys the games use marked, and a trail of the
// pointer with its clicks and wheel.
import { el, fit, readColours, type Experiment } from '../../../pages/tv/lab/src/kit.ts';

// The keys the TV games listen for, and what for.
const GAME_KEYS: Record<string, string> = {
  Enter: 'start', KeyP: 'pause', KeyM: 'mute', KeyV: 'push to talk', KeyH: 'horn', ArrowLeft: 'steer', ArrowRight: 'steer',
  ArrowUp: 'steer', ArrowDown: 'steer', Space: 'jump or catch', Digit1: 'red', Digit2: 'yellow', Digit3: 'green', Digit4: 'blue',
  BracketLeft: 'dial down', BracketRight: 'dial up', KeyD: 'diagnostics', Escape: 'leave',
};
const TRAIL = 60;

export function keysExperiment(): Experiment {
  const root = el('section', 'experiment');
  const canvas = el('canvas');
  const held = el('p', 'held', 'Press any key, move the mouse, click or scroll');
  const lines = el('ol', 'log');
  root.append(canvas, held, lines);
  const ctx = canvas.getContext('2d')!;
  const down = new Map<string, string>();
  const trail: { x: number; y: number }[] = [];
  const clicks: { x: number; y: number; button: number; at: number }[] = [];
  let wheel = 0;
  let showing = false;

  function line(text: string) {
    lines.prepend(el('li', '', text));
    while (lines.children.length > 10) lines.lastElementChild?.remove();
  }
  function showHeld() {
    held.textContent = down.size ? [...down.values()].join(' + ') : 'No keys held';
  }
  const onKey = (event: KeyboardEvent) => {
    if (!showing) return;
    if (event.type === 'keydown') {
      if (event.repeat) return;
      down.set(event.code, event.key === ' ' ? 'Space' : event.key);
      const use = GAME_KEYS[event.code];
      line(`${event.code} (“${event.key}”)${use ? ` · the games use it to ${use}` : ''}`);
    } else down.delete(event.code);
    showHeld();
  };
  const onPointer = (event: PointerEvent) => {
    if (!showing) return;
    const rect = canvas.getBoundingClientRect();
    const at = { x: (event.clientX - rect.left) * devicePixelRatio, y: (event.clientY - rect.top) * devicePixelRatio };
    if (event.type === 'pointermove') { trail.push(at); if (trail.length > TRAIL) trail.shift(); }
    if (event.type === 'pointerdown') {
      clicks.push({ ...at, button: event.button, at: performance.now() });
      line(`${['Left', 'Middle', 'Right', 'Back', 'Forward'][event.button] ?? `Button ${event.button}`} click (${event.pointerType})`);
    }
  };
  const onWheel = (event: WheelEvent) => { if (showing) wheel += event.deltaY; };
  addEventListener('keydown', onKey);
  addEventListener('keyup', onKey);
  addEventListener('pointermove', onPointer);
  addEventListener('pointerdown', onPointer);
  addEventListener('wheel', onWheel, { passive: true });
  addEventListener('contextmenu', event => { if (showing) event.preventDefault(); });

  return {
    root,
    update() {
      if (!showing) document.body.classList.add('pointer');
      showing = true;
    },
    frame(time) {
      const { width, height } = fit(canvas);
      const colours = readColours();
      ctx.clearRect(0, 0, width, height);
      ctx.strokeStyle = colours.accent;
      ctx.lineWidth = 4;
      ctx.beginPath();
      trail.forEach((point, i) => (i ? ctx.lineTo(point.x, point.y) : ctx.moveTo(point.x, point.y)));
      ctx.stroke();
      for (const click of clicks.filter(item => time - item.at < 800)) {
        ctx.strokeStyle = click.button === 0 ? colours.ink : colours.accent;
        ctx.beginPath();
        ctx.arc(click.x, click.y, 10 + (time - click.at) / 10, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (wheel) {
        ctx.fillStyle = colours.ink;
        ctx.font = `${Math.round(height * 0.03)}px ${colours.font}`;
        ctx.fillText(`Wheel ${Math.round(wheel)}`, width * 0.02, height * 0.95);
      }
    },
    leave() {
      showing = false;
      document.body.classList.remove('pointer');
      down.clear();
    },
  };
}
