// Small synthesised sounds for the cockpit; nothing is recorded or loaded.
import type { WorldEvent } from './world.ts';

export class CockpitSound {
  muted = false;
  private context: AudioContext | undefined;

  private tone(start: number, from: number, to: number, length: number, volume: number, type: OscillatorType = 'sine') {
    this.context ??= new AudioContext();
    const ctx = this.context;
    const at = ctx.currentTime + start;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, at);
    osc.frequency.exponentialRampToValueAtTime(to, at + length);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(volume, at + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    osc.connect(gain).connect(ctx.destination);
    osc.start(at);
    osc.stop(at + length + 0.05);
  }

  play(event: WorldEvent): void {
    if (this.muted) return;
    switch (event.kind) {
      case 'ring':
        this.tone(0, 784, 1047, 0.2, 0.15);
        break;
      case 'fault':
        for (const i of [0, 1]) this.tone(i * 0.25, 660, 640, 0.15, 0.15, 'square');
        break;
      case 'code':
        if (event.outcome === 'right') this.tone(0, 1200 + event.entered * 120, 1200 + event.entered * 120, 0.06, 0.1, 'square');
        else this.tone(0, 300, 200, 0.25, 0.12, 'sawtooth');
        break;
      case 'no-effect':
        this.tone(0, 300, 290, 0.15, 0.1, 'triangle');
        break;
      case 'worse':
        this.tone(0, 220, 150, 0.3, 0.2, 'sawtooth');
        break;
      case 'crash':
        this.tone(0, 180, 40, 0.7, 0.35, 'sawtooth');
        this.tone(0.05, 120, 30, 0.6, 0.25, 'square');
        break;
      case 'fixed':
        for (const [i, f] of [523, 659, 784].entries()) this.tone(i * 0.08, f, f, 0.18, 0.14, 'triangle');
        break;
      case 'horn':
        this.tone(0, 392, 392, 0.35, 0.2, 'sawtooth');
        this.tone(0, 494, 494, 0.35, 0.15, 'sawtooth');
        break;
      case 'landed':
        for (const [i, f] of [523, 659, 784, 1047, 1319].entries()) this.tone(i * 0.12, f, f, 0.3, 0.15, 'triangle');
        break;
    }
  }

  // The whole ladder done: a fanfare, up and up, then a chord.
  party(): void {
    if (this.muted) return;
    const notes = [523, 659, 784, 1047, 784, 1047, 1319, 1568];
    notes.forEach((f, i) => this.tone(0.6 + i * 0.13, f, f, 0.22, 0.14, 'triangle'));
    for (const f of [1047, 1319, 1568]) this.tone(0.6 + notes.length * 0.13, f, f, 0.9, 0.1, 'triangle');
  }

  start(): void {
    if (this.muted) return;
    this.tone(0, 110, 220, 0.6, 0.15, 'sawtooth');
  }
}
