import { PLATFORMS } from './world.js';
import type { World } from './world.js';

export type Cue = 'start' | 'jump' | 'fall' | 'diamond' | 'win' | 'bump';
// Feet below the ground's surface can only mean a player has dropped into a gap.
const GAP_DEPTH = Math.min(...PLATFORMS.filter(p => p.h > 40).map(p => p.y)) + 20;

// Sounds follow from what changed in one fixed tick; audio never feeds back into the world.
export function cues(before: World, after: World): Cue[] {
  const result: Cue[] = [];
  if (before.tick === 0 && after.tick === 1) result.push('start');
  for (const id of after.active) {
    const old = before.players[id];
    const now = after.players[id];
    if (!old || !now) continue;
    // Sent back from above the ground, as by a swinging ball: a bump. A drop into a gap has already played its fall.
    if (now.rescues > old.rescues) { if (old.y + old.h <= GAP_DEPTH) result.push('bump'); continue; }
    // A heart lost to the boss is a bump too.
    if (now.hearts < old.hearts) result.push('bump');
    if (now.vy < -600 && old.vy >= -600) result.push('jump');
    if (now.y + now.h > GAP_DEPTH && old.y + old.h <= GAP_DEPTH) result.push('fall');
  }
  const strength = (world: World) => world.bossHealth.reduce((sum, health) => sum + health, world.spawnerHealth);
  if (strength(after) < strength(before) && !result.includes('bump')) result.push('bump');
  if (after.collected.length > before.collected.length) result.push('diamond');
  if (after.won && !before.won) result.push('win');
  return result;
}

type Note = { from: number; to?: number; start: number; length: number; wave: OscillatorType; volume: number };

// Soft, short synthesised tones, used whenever the family has not recorded a cue.
const SCORES: Record<Cue, Note[]> = {
  start: [],
  jump: [{ from: 330, to: 660, start: 0, length: 0.14, wave: 'triangle', volume: 0.35 }],
  diamond: [
    { from: 1319, start: 0, length: 0.18, wave: 'sine', volume: 0.3 },
    { from: 1976, start: 0.08, length: 0.3, wave: 'sine', volume: 0.25 },
  ],
  fall: [{ from: 520, to: 180, start: 0, length: 0.35, wave: 'triangle', volume: 0.3 }],
  bump: [{ from: 190, to: 70, start: 0, length: 0.22, wave: 'sine', volume: 0.4 }],
  win: [523, 659, 784, 1047].map((from, i) => ({ from, start: i * 0.12, length: 0.35, wave: 'triangle' as OscillatorType, volume: 0.3 })),
};

export class SoundBoard {
  private context?: AudioContext;
  private takes: Partial<Record<Cue, AudioBuffer[]>> = {};
  private playing: Partial<Record<Cue, AudioBufferSourceNode>> = {};
  private last: Partial<Record<Cue, number>> = {};
  muted = false;

  private audio(): AudioContext | undefined {
    if (typeof AudioContext === 'undefined') return undefined;
    this.context ??= new AudioContext();
    if (this.context.state === 'suspended') void this.context.resume();
    return this.context;
  }

  // Recorded takes replace the synthesised tones for their cue once decoded.
  async load(manifest = '/family-art/sounds.json') {
    const ctx = this.audio();
    if (!ctx) return;
    try {
      const listing: Partial<Record<Cue, string[]>> = await (await fetch(manifest)).json();
      for (const [cue, files] of Object.entries(listing) as [Cue, string[]][]) {
        const buffers = await Promise.all(files.map(async file => ctx.decodeAudioData(await (await fetch(file)).arrayBuffer())));
        this.takes[cue] = buffers;
      }
    } catch {
      // Missing or unreadable recordings leave the synthesised tones in place.
    }
  }

  play(cue: Cue) {
    if (this.muted) return;
    const ctx = this.audio();
    if (!ctx) return;
    const takes = this.takes[cue];
    if (takes?.length) this.voice(ctx, cue, takes);
    else this.tone(ctx, cue);
  }

  // A new take cuts off the previous one for the same cue, and never repeats it twice in a row.
  private voice(ctx: AudioContext, cue: Cue, takes: AudioBuffer[]) {
    let pick = Math.floor(Math.random() * takes.length);
    if (takes.length > 1 && pick === this.last[cue]) pick = (pick + 1) % takes.length;
    this.last[cue] = pick;
    this.playing[cue]?.stop();
    const source = ctx.createBufferSource();
    source.buffer = takes[pick];
    source.connect(ctx.destination);
    source.start();
    this.playing[cue] = source;
  }

  private tone(ctx: AudioContext, cue: Cue) {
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
