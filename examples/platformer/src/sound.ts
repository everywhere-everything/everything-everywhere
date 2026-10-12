import type { World } from './world.js';

export type Cue = 'jump' | 'diamond' | 'rescue' | 'win';

// Sounds follow from what changed in one fixed tick; audio never feeds back into the world.
export function cues(before: World, after: World): Cue[] {
  const result: Cue[] = [];
  for (const id of after.active) {
    const old = before.players[id];
    const now = after.players[id];
    if (!old || !now) continue;
    if (now.rescues > old.rescues) result.push('rescue');
    else if (now.vy < -600 && old.vy >= -600) result.push('jump');
  }
  if (after.collected.length > before.collected.length) result.push('diamond');
  if (after.won && !before.won) result.push('win');
  return result;
}

type Note = { from: number; to?: number; start: number; length: number; wave: OscillatorType; volume: number };

// Soft, short synthesised tones; no audio files to download or store.
const SCORES: Record<Cue, Note[]> = {
  jump: [{ from: 330, to: 660, start: 0, length: 0.14, wave: 'triangle', volume: 0.35 }],
  diamond: [
    { from: 1319, start: 0, length: 0.18, wave: 'sine', volume: 0.3 },
    { from: 1976, start: 0.08, length: 0.3, wave: 'sine', volume: 0.25 },
  ],
  rescue: [{ from: 520, to: 180, start: 0, length: 0.35, wave: 'triangle', volume: 0.3 }],
  win: [523, 659, 784, 1047].map((from, i) => ({ from, start: i * 0.12, length: 0.35, wave: 'triangle' as OscillatorType, volume: 0.3 })),
};

export class SoundBoard {
  private context?: AudioContext;
  muted = false;

  play(cue: Cue) {
    if (this.muted || typeof AudioContext === 'undefined') return;
    this.context ??= new AudioContext();
    const ctx = this.context;
    if (ctx.state === 'suspended') void ctx.resume();
    const now = ctx.currentTime;
    for (const note of SCORES[cue]) {
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      oscillator.type = note.wave;
      oscillator.frequency.setValueAtTime(note.from, now + note.start);
      if (note.to) oscillator.frequency.exponentialRampToValueAtTime(note.to, now + note.start + note.length);
      gain.gain.setValueAtTime(0.0001, now + note.start);
      gain.gain.exponentialRampToValueAtTime(note.volume, now + note.start + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + note.start + note.length);
      oscillator.connect(gain).connect(ctx.destination);
      oscillator.start(now + note.start);
      oscillator.stop(now + note.start + note.length + 0.02);
    }
  }
}
