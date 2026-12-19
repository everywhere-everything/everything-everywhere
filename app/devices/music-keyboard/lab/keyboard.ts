// The music keyboard: keys held and how hard, every knob, button and pedal, and the bend wheel, live against what
// the Pi has learnt about this keyboard. The Dev lab page plays notes and the chime back to keyboards with sound.
import { PEDAL_NAMES, controlKind, describeProfile, keyRange, noteName, type MidiProfile } from '../midi-profile.ts';
import { el, fit, readColours, type Experiment } from '../../../pages/tv/lab/src/kit.ts';
import { emptyPlayed, play } from './keyboard-state.ts';

// Before the keys are known, a 61-key keyboard's range is drawn.
const LOW = 36;
const HIGH = 96;
const BLACK = [1, 3, 6, 8, 10];

export function keyboardExperiment(): Experiment {
  const root = el('section', 'experiment');
  const canvas = el('canvas');
  const about = el('p', 'how');
  root.append(about, canvas);
  const ctx = canvas.getContext('2d')!;
  let state = emptyPlayed();
  let profile: MidiProfile | null = null;

  function piano(x: number, y: number, w: number, h: number) {
    const colours = readColours();
    const range = profile ? keyRange(profile) : null;
    const [low, high] = range && range.span >= 12 ? [range.lowest, range.highest] : [LOW, HIGH];
    const whites = [];
    for (let note = low; note <= high; note++) if (!BLACK.includes(note % 12)) whites.push(note);
    const kw = w / whites.length;
    whites.forEach((note, i) => {
      const velocity = state.held.get(note);
      ctx.fillStyle = velocity ? colours.accent : '#f7f2e7';
      ctx.globalAlpha = velocity ? 0.4 + (velocity / 127) * 0.6 : 1;
      ctx.fillRect(x + i * kw, y, kw - 1, h);
      ctx.globalAlpha = 1;
      if (note % 12 === 0) { ctx.fillStyle = '#1d1a24'; ctx.font = `${Math.round(kw * 0.5)}px ${colours.font}`; ctx.textAlign = 'center'; ctx.fillText(noteName(note), x + (i + 0.5) * kw, y + h - kw * 0.4); }
    });
    for (let note = low; note <= high; note++) {
      if (!BLACK.includes(note % 12)) continue;
      const before = whites.indexOf(note - 1);
      if (before < 0) continue;
      const velocity = state.held.get(note);
      ctx.fillStyle = velocity ? colours.accent : '#1d1a24';
      ctx.fillRect(x + (before + 0.68) * kw, y, kw * 0.64, h * 0.6);
    }
  }

  function bars(x: number, y: number, w: number, h: number) {
    const colours = readColours();
    const controls = [...state.controls.entries()].sort(([a], [b]) => a - b);
    const items: [string, number][] = [
      ['Bend', (state.bend + 1) / 2],
      ...controls.map(([number, value]): [string, number] => {
        const seen = profile?.controls.find(item => item.number === number);
        const kind = seen ? controlKind(seen) : 'other';
        return [`${PEDAL_NAMES[number] ?? (kind === 'other' ? 'Control' : kind[0].toUpperCase() + kind.slice(1))} ${number}`, value / 127];
      }),
    ].slice(0, 16) as [string, number][];
    const bw = w / Math.max(8, items.length);
    items.forEach(([label, level], i) => {
      ctx.strokeStyle = colours.ink;
      ctx.lineWidth = 2;
      ctx.strokeRect(x + i * bw + bw * 0.25, y, bw * 0.5, h * 0.75);
      ctx.fillStyle = colours.accent;
      ctx.fillRect(x + i * bw + bw * 0.25, y + h * 0.75 * (1 - level), bw * 0.5, h * 0.75 * level);
      ctx.fillStyle = colours.ink;
      ctx.font = `${Math.round(h * 0.07)}px ${colours.font}`;
      ctx.textAlign = 'center';
      ctx.fillText(label, x + (i + 0.5) * bw, y + h * 0.88);
    });
  }

  return {
    root,
    status(status) {
      profile = status.midi?.profile ?? null;
      about.textContent = status.midi
        ? [status.midi.name, ...describeProfile(status.midi.profile)].join(' · ')
        : 'No music keyboard plugged into the Pi';
    },
    event(event) {
      if (event.source === 'music-keyboard') state = play(state, event.bytes);
    },
    frame() {
      const { width, height } = fit(canvas);
      const colours = readColours();
      ctx.clearRect(0, 0, width, height);
      piano(width * 0.03, height * 0.05, width * 0.94, height * 0.4);
      bars(width * 0.03, height * 0.52, width * 0.94, height * 0.36);
      ctx.fillStyle = colours.ink;
      ctx.font = `${Math.round(height * 0.035)}px ${colours.font}`;
      ctx.textAlign = 'left';
      ctx.fillText(state.last || 'Play a key, turn a knob or press a pedal', width * 0.03, height * 0.96);
    },
    leave() {
      state = emptyPlayed();
    },
  };
}
