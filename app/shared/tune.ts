// The preflight's wake-up tune: four rising notes, the same on the TV and every phone, so the children can
// hear the sound travel round the room. Synthesised, so there is no recording to license or download.
const NOTES = [392, 523.25, 659.25, 783.99];
const GAP = 0.16;

let context: AudioContext | undefined;
export function sound(): AudioContext | undefined {
  try { context ??= new AudioContext(); } catch { return undefined; }
  return context;
}

// Phones play nothing until the page is touched; the first touch anywhere readies the sound for later.
export function readySoundOnTouch(): void {
  addEventListener('pointerdown', () => void sound()?.resume(), { once: true, capture: true });
}

// `finale` holds the last note under a chord.
export function playTune(kind: 'tune' | 'finale' = 'tune', volume = 0.25): void {
  const ctx = sound();
  if (!ctx) return;
  void ctx.resume().catch(() => {});
  const start = ctx.currentTime + 0.05;
  NOTES.forEach((frequency, i) => note(ctx, frequency, start + i * GAP, kind === 'finale' && i === NOTES.length - 1 ? 1.8 : 0.35, volume));
  if (kind === 'finale') for (const frequency of [523.25, 659.25]) note(ctx, frequency, start + (NOTES.length - 1) * GAP, 1.8, volume * 0.6);
}

function note(ctx: AudioContext, frequency: number, at: number, length: number, volume: number) {
  const oscillator = ctx.createOscillator();
  const gain = ctx.createGain();
  oscillator.type = 'triangle';
  oscillator.frequency.value = frequency;
  gain.gain.setValueAtTime(0, at);
  gain.gain.linearRampToValueAtTime(volume, at + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.001, at + length);
  oscillator.connect(gain).connect(ctx.destination);
  oscillator.start(at);
  oscillator.stop(at + length + 0.05);
}
