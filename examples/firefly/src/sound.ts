// Small synthesised sounds for the garden; nothing is recorded or loaded.
import type { FireflyColour } from '../../../shared/protocol.ts';
import type { WorldEvent } from './world.ts';

const PITCH: Record<FireflyColour, number> = { gold: 880, blue: 988, pink: 1175, green: 1319 };

export class GardenSound {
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
      case 'catch':
        this.tone(0, PITCH[event.colour], PITCH[event.colour] * 1.5, 0.18, 0.18);
        this.tone(0.09, PITCH[event.colour] * 1.5, PITCH[event.colour] * 2, 0.15, 0.1);
        break;
      case 'wrong-colour':
        for (const [i, f] of [1400, 1700, 1500].entries()) this.tone(i * 0.07, f, f * 1.1, 0.06, 0.08, 'triangle');
        break;
      case 'hoot':
        this.tone(0, 330, 300, 0.35, 0.25);
        this.tone(0.45, 330, 290, 0.5, 0.25);
        break;
      case 'won':
        for (const [i, f] of [523, 659, 784, 1047, 1319].entries()) this.tone(i * 0.12, f, f, 0.3, 0.15, 'triangle');
        break;
    }
  }

  start(): void {
    if (this.muted) return;
    for (const [i, f] of [660, 880].entries()) this.tone(i * 0.1, f, f * 1.2, 0.15, 0.12);
  }
}
