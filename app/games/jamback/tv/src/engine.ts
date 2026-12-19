// Turns the composer's hits into sound with Tone.js. Every instrument is synthesised here; nothing is recorded or
// loaded. Bars are scheduled a moment ahead on the audio clock, and each bar reads the band as it is when the bar
// is written, so every change lands on the next bar.
import * as Tone from 'tone';
import { composeBar, stepSeconds, stepTime, STEPS, STYLES, type Hit, type Voice } from './composer.ts';
import type { BandSlot, JambackDirection, SongColour, SongPart, ThingSound } from '#shared/protocol.ts';

type Box = Pick<JambackDirection, 'colour' | 'part' | 'slots' | 'things'>;
// A bar as written: when it starts on the audio clock, its colour, and the length of its sixteenths.
type Bar = { bar: number; at: number; colour: SongColour; part: SongPart; step: number };
export type Played = { slot: BandSlot; voice: Voice; at: number; velocity: number };

// How far ahead bars are written, and how often the clock is checked.
const AHEAD = 0.25;
const TICK_MS = 25;
// The level the whole song plays at, leaving room for the band to add up before the limiter.
const LEVEL = 0.7;

const hz = (note: number) => 440 * 2 ** ((note - 69) / 12);

// The Pi renders the song on one core, and at the usual 48 kHz it falls behind and the TV goes quiet. A third
// fewer samples still keeps everything up to 16 kHz, above what the TV's speakers give back.
export const SAMPLE_RATE = 32000;

// The song's own audio clock, made before anything else asks Tone.js for one.
export function useSongContext(): void {
  Tone.setContext(new Tone.Context({ context: new AudioContext({ sampleRate: SAMPLE_RATE }) }), true);
}

// The mix for each colour: how hard the kick pumps the rest, how much echo and room, and how dirty the bass is.
const MIX: Record<SongColour, { duck: number; reverb: number; delay: number; drive: number; kick: number }> = {
  red: { duck: 0.3, reverb: 0.18, delay: 0.22, drive: 0.35, kick: 31 },
  yellow: { duck: 0.6, reverb: 0.2, delay: 0.18, drive: 0.1, kick: 33 },
  green: { duck: 0.85, reverb: 0.25, delay: 0.1, drive: 0.05, kick: 36 },
  blue: { duck: 0.5, reverb: 0.45, delay: 0.32, drive: 0.4, kick: 33 },
};

export class SongEngine {
  muted = false;
  // Hits that have been scheduled, for the TV to light the band in time.
  played: Played[] = [];
  private box: Box | undefined;
  private seed = 1;
  private bars: Bar[] = [];
  private nextBar = 0;
  private nextAt = 0;
  private partStart = 0;
  private lastPart: SongPart = 'verse';
  private timer: ReturnType<typeof setInterval> | undefined;
  private graph: ReturnType<typeof buildGraph> | undefined;
  private last = new Map<object, number>();

  // Starts the song from its first bar. Browsers only allow sound once the page may play it.
  async start(box: Box, seed: number): Promise<void> {
    await Tone.start();
    clearInterval(this.timer);
    this.begin(box, seed);
    await this.graph!.reverb.ready;
    this.timer = setInterval(() => this.tick(), TICK_MS);
  }

  // Sets the song back to its first bar at `at`, without writing any bars yet.
  begin(box: Box, seed: number, at = Tone.getContext().currentTime + 0.1): void {
    this.graph ??= buildGraph();
    this.box = box;
    this.seed = seed;
    this.bars = [];
    this.played = [];
    this.nextBar = 0;
    this.partStart = 0;
    this.lastPart = box.part;
    this.nextAt = at;
    this.graph.master.gain.cancelScheduledValues(at);
    this.graph.master.gain.setValueAtTime(this.muted ? 0 : LEVEL, at);
  }

  // Writes bars until the song reaches `time` on the audio clock, as the live clock does a moment ahead,
  // or all at once to render a song.
  writeUntil(time: number): void {
    while (this.box && this.nextAt < time) this.writeBar();
  }

  // Lets the last notes ring out, then stops writing bars.
  stop(): void {
    clearInterval(this.timer);
    this.timer = undefined;
    if (!this.graph) return;
    const now = Tone.getContext().currentTime;
    this.graph.master.gain.cancelScheduledValues(now);
    this.graph.master.gain.setTargetAtTime(0, now, 0.4);
  }

  get running(): boolean {
    return this.timer !== undefined;
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (!this.graph) return;
    const now = Tone.getContext().currentTime;
    this.graph.master.gain.cancelScheduledValues(now);
    this.graph.master.gain.setTargetAtTime(muted || !this.running ? 0 : LEVEL, now, 0.05);
  }

  // The band as the director, the keys and the phones leave it. A new colour or part is heard from the next bar,
  // and a rising sweep fills the rest of this one so the room hears it coming.
  update(box: Box): void {
    const before = this.box;
    this.box = box;
    if (!before || !this.running || !this.graph) return;
    if (before.colour !== box.colour || before.part !== box.part) this.rise();
  }

  // A thing that has just joined plays once straight away, then takes its place in the song from the next bar.
  preview(sound: ThingSound): void {
    if (!this.graph || !this.box || this.muted) return;
    const style = STYLES[this.box.colour];
    const at = Tone.getContext().currentTime + 0.03;
    this.play({ slot: 'thing-1', voice: sound, step: 0, notes: [style.scale[5]], velocity: 1, steps: 3 }, at, stepSeconds(style.bpm));
  }

  // Where the song is now: the bar, the sixteenth within it (with its fraction), its colour and part.
  position(): { bar: number; step: number; colour: SongColour; part: SongPart } | undefined {
    const now = Tone.getContext().currentTime;
    const current = this.bars.findLast(bar => bar.at <= now);
    if (!current) return undefined;
    return { bar: current.bar, step: Math.min(STEPS - 0.001, (now - current.at) / current.step), colour: current.colour, part: current.part };
  }

  now(): number {
    return Tone.getContext().currentTime;
  }

  private tick() {
    const now = Tone.getContext().currentTime;
    // After a stall (a hidden tab), start again from now rather than playing the missed bars at once.
    if (this.nextAt < now) this.nextAt = now + 0.05;
    this.writeUntil(now + AHEAD);
    this.played = this.played.filter(hit => hit.at > now - 2);
    this.bars = this.bars.filter(bar => bar.at > now - 30);
  }

  private writeBar() {
    const graph = this.graph!;
    const box = this.box!;
    const style = STYLES[box.colour];
    const mix = MIX[box.colour];
    const step = stepSeconds(style.bpm);
    const at = this.nextAt;
    if (box.part !== this.lastPart) { this.partStart = this.nextBar; this.lastPart = box.part; }
    const barInPart = this.nextBar - this.partStart;

    // The colour's mix and the part's filter, set at the bar line.
    graph.delay.delayTime.setValueAtTime(step * 3, at);
    graph.delaySend.gain.setValueAtTime(mix.delay, at);
    graph.reverbSend.gain.setValueAtTime(mix.reverb, at);
    graph.drive.wet.setValueAtTime(mix.drive, at);
    graph.tone.frequency.cancelScheduledValues(at);
    graph.tone.frequency.setValueAtTime(graph.tone.frequency.getValueAtTime(at), at);
    graph.tone.frequency.exponentialRampToValueAtTime(box.part === 'break' ? 900 : 18000, at + step * 4);

    for (const hit of composeBar(box, this.nextBar, barInPart, this.seed)) {
      const time = at + stepTime(style, hit.step);
      this.play(hit, time, step);
      if (hit.voice === 'kick') this.pump(time, mix.duck, step);
      this.played.push({ slot: hit.slot, voice: hit.voice, at: time, velocity: hit.velocity });
    }
    this.bars.push({ bar: this.nextBar, at, colour: box.colour, part: box.part, step });
    this.nextAt = at + STEPS * step;
    this.nextBar++;
  }

  // Monophonic instruments refuse two notes at the same moment, so a clash moves the later one on a hair.
  private when(instrument: object, time: number): number {
    const last = this.last.get(instrument) ?? 0;
    const at = time <= last ? last + 0.002 : time;
    this.last.set(instrument, at);
    return at;
  }

  private play(hit: Hit, time: number, step: number) {
    const g = this.graph!;
    const colour = this.box!.colour;
    const length = hit.steps * step;
    const v = hit.velocity;
    switch (hit.voice) {
      case 'kick':
        g.kick.triggerAttackRelease(hz(MIX[colour].kick), 0.3, this.when(g.kick, time), v);
        break;
      case 'snare':
        g.snare.triggerAttackRelease(0.15, this.when(g.snare, time), v);
        g.snareBody.triggerAttackRelease(185, 0.08, this.when(g.snareBody, time), v * 0.7);
        break;
      case 'clap':
        for (const [i, gap] of [0, 0.011, 0.023].entries()) g.clap.triggerAttackRelease(i === 2 ? 0.14 : 0.02, this.when(g.clap, time + gap), v);
        break;
      case 'hat':
        g.hat.triggerAttackRelease(0.03, this.when(g.hat, time), v);
        break;
      case 'open-hat':
        g.openHat.triggerAttackRelease(0.25, this.when(g.openHat, time), v);
        break;
      case 'shaker':
        g.shaker.triggerAttackRelease(0.05, this.when(g.shaker, time), v);
        break;
      case 'perc':
        g.perc.triggerAttackRelease(hz(84), 0.05, this.when(g.perc, time), v);
        break;
      case 'crash':
        g.crash.triggerAttackRelease(1.8, this.when(g.crash, time), v);
        break;
      case 'bass': {
        const bass = g.bass[colour];
        bass.portamento = hit.glide ? step * 1.5 : 0;
        bass.triggerAttackRelease(hz(hit.notes[0]), length, this.when(bass, time), v);
        break;
      }
      case 'chords':
        g.chords[colour].triggerAttackRelease(hit.notes.map(hz), length, time, v);
        break;
      case 'tune':
        g.tune[colour].triggerAttackRelease(hit.notes.map(hz), length, time, v);
        break;
      case 'ring':
        g.ring.triggerAttackRelease(hit.notes.map(hz), length, time, v);
        break;
      case 'thump':
        g.thump.triggerAttackRelease(hz(hit.notes[0]), 0.3, this.when(g.thump, time), v);
        break;
      case 'snap':
        g.snap.triggerAttackRelease(0.03, this.when(g.snap, time), v);
        g.snapClick.triggerAttackRelease(2400, 0.015, this.when(g.snapClick, time), v * 0.6);
        break;
      case 'bounce':
        g.bounce.triggerAttackRelease(hz(hit.notes[0]), length, this.when(g.bounce, time), v);
        break;
      case 'mystery': {
        // A boing: the note drops and springs back past where it started.
        const at = this.when(g.mystery, time);
        const f = hz(hit.notes[0]);
        g.mystery.triggerAttackRelease(f, 0.4, at, v);
        g.mystery.frequency.setValueAtTime(f * 1.5, at);
        g.mystery.frequency.exponentialRampToValueAtTime(f * 0.6, at + 0.09);
        g.mystery.frequency.exponentialRampToValueAtTime(f * 1.25, at + 0.32);
        break;
      }
    }
  }

  // The kick pushes everything else down for a moment, which makes the song breathe with the beat.
  private pump(time: number, depth: number, step: number) {
    const gain = this.graph!.duck.gain;
    gain.cancelScheduledValues(time);
    gain.setValueAtTime(1, time);
    gain.linearRampToValueAtTime(depth, time + 0.008);
    gain.linearRampToValueAtTime(1, time + step * 3);
  }

  // A rising wash of noise from now to the next bar line.
  private rise() {
    const g = this.graph!;
    const now = Tone.getContext().currentTime + 0.02;
    const until = this.nextAt > now + 0.2 ? this.nextAt : now + 0.4;
    g.riser.envelope.attack = until - now;
    g.riser.triggerAttackRelease(until - now, this.when(g.riser, now), 0.8);
    g.riserFilter.frequency.cancelScheduledValues(now);
    g.riserFilter.frequency.setValueAtTime(300, now);
    g.riserFilter.frequency.exponentialRampToValueAtTime(7000, until);
  }
}

function buildGraph() {
  // Master: a tone filter for breaks, glue compression, a limiter, and a soft clip after it for what the limiter
  // is too slow to catch, so nothing clips harshly on the TV's speakers.
  const clip = new Tone.WaveShaper(value => Math.tanh(value * 1.1) / Math.tanh(1.1), 4096).toDestination();
  const limiter = new Tone.Limiter(-3).connect(clip);
  const glue = new Tone.Compressor({ threshold: -16, ratio: 3, attack: 0.01, release: 0.18 }).connect(limiter);
  const tone = new Tone.Filter({ type: 'lowpass', frequency: 18000, rolloff: -24, Q: 0.7 }).connect(glue);
  const master = new Tone.Gain(0).connect(tone);
  const reverb = new Tone.Reverb({ decay: 1.8, preDelay: 0.02, wet: 1 }).connect(master);
  const delay = new Tone.FeedbackDelay({ delayTime: 0.3, feedback: 0.38, wet: 1 }).connect(master);
  delay.connect(reverb);
  const reverbSend = new Tone.Gain(0.2).connect(reverb);
  const delaySend = new Tone.Gain(0.2).connect(delay);
  // Everything but the drums passes through the pump.
  const duck = new Tone.Gain(1).connect(master);
  const drums = new Tone.Gain(1).connect(master);
  const sendBoth = (node: Tone.ToneAudioNode, room: number, echo: number) => {
    if (room) node.connect(new Tone.Gain(room).connect(reverbSend));
    if (echo) node.connect(new Tone.Gain(echo).connect(delaySend));
    return node;
  };

  const kick = new Tone.MembraneSynth({ pitchDecay: 0.045, octaves: 6, oscillator: { type: 'sine' }, envelope: { attack: 0.001, decay: 0.42, sustain: 0, release: 0.1 }, volume: -4 }).connect(drums);
  const snareTone = new Tone.Filter({ type: 'highpass', frequency: 1600 }).connect(drums);
  sendBoth(snareTone, 0.5, 0);
  const snare = new Tone.NoiseSynth({ noise: { type: 'white' }, envelope: { attack: 0.001, decay: 0.16, sustain: 0, release: 0.05 }, volume: -10 }).connect(snareTone);
  const snareBody = new Tone.Synth({ oscillator: { type: 'triangle' }, envelope: { attack: 0.001, decay: 0.07, sustain: 0, release: 0.02 }, volume: -12 }).connect(drums);
  const clapTone = new Tone.Filter({ type: 'bandpass', frequency: 1400, Q: 1.1 }).connect(drums);
  sendBoth(clapTone, 0.7, 0);
  const clap = new Tone.NoiseSynth({ noise: { type: 'pink' }, envelope: { attack: 0.001, decay: 0.12, sustain: 0, release: 0.02 }, volume: -6 }).connect(clapTone);
  const hatTone = new Tone.Filter({ type: 'highpass', frequency: 7800 }).connect(drums);
  const hat = new Tone.NoiseSynth({ noise: { type: 'white' }, envelope: { attack: 0.001, decay: 0.035, sustain: 0, release: 0.01 }, volume: -18 }).connect(hatTone);
  const openHat = new Tone.NoiseSynth({ noise: { type: 'white' }, envelope: { attack: 0.002, decay: 0.26, sustain: 0, release: 0.05 }, volume: -22 }).connect(hatTone);
  const shakerTone = new Tone.Filter({ type: 'bandpass', frequency: 5600, Q: 1.4 }).connect(drums);
  const shaker = new Tone.NoiseSynth({ noise: { type: 'white' }, envelope: { attack: 0.004, decay: 0.05, sustain: 0, release: 0.01 }, volume: -24 }).connect(shakerTone);
  const perc = sendBoth(new Tone.MembraneSynth({ pitchDecay: 0.008, octaves: 1.5, envelope: { attack: 0.001, decay: 0.06, sustain: 0, release: 0.02 }, volume: -16 }).connect(drums), 0.4, 0.3) as Tone.MembraneSynth;
  const crashTone = new Tone.Filter({ type: 'highpass', frequency: 3800 }).connect(drums);
  sendBoth(crashTone, 0.6, 0);
  const crash = new Tone.NoiseSynth({ noise: { type: 'white' }, envelope: { attack: 0.001, decay: 1.6, sustain: 0, release: 0.3 }, volume: -22 }).connect(crashTone);

  // The bass: a dirty saw, a funky square, a round woody one, and a deep sliding sine.
  const drive = new Tone.Distortion({ distortion: 0.4, wet: 0.2 }).connect(duck);
  const bassOut = new Tone.Filter({ type: 'lowpass', frequency: 2400 }).connect(drive);
  const bass: Record<SongColour, Tone.MonoSynth> = {
    red: new Tone.MonoSynth({ oscillator: { type: 'sawtooth' }, filter: { Q: 3, type: 'lowpass', rolloff: -24 }, filterEnvelope: { attack: 0.001, decay: 0.16, sustain: 0.15, release: 0.1, baseFrequency: 90, octaves: 3.4 }, envelope: { attack: 0.003, decay: 0.2, sustain: 0.55, release: 0.06 }, volume: -13 }),
    yellow: new Tone.MonoSynth({ oscillator: { type: 'square' }, filter: { Q: 2, type: 'lowpass', rolloff: -24 }, filterEnvelope: { attack: 0.001, decay: 0.12, sustain: 0.1, release: 0.08, baseFrequency: 140, octaves: 3 }, envelope: { attack: 0.002, decay: 0.18, sustain: 0.4, release: 0.05 }, volume: -12 }),
    green: new Tone.MonoSynth({ oscillator: { type: 'triangle' }, filter: { Q: 1, type: 'lowpass' }, filterEnvelope: { attack: 0.002, decay: 0.3, sustain: 0.5, release: 0.2, baseFrequency: 300, octaves: 2 }, envelope: { attack: 0.004, decay: 0.3, sustain: 0.5, release: 0.15 }, volume: -9 }),
    blue: new Tone.MonoSynth({ oscillator: { type: 'sine' }, filter: { Q: 0.5, type: 'lowpass' }, filterEnvelope: { attack: 0.001, decay: 0.5, sustain: 1, release: 0.4, baseFrequency: 1200, octaves: 1 }, envelope: { attack: 0.002, decay: 1.4, sustain: 0.45, release: 0.35 }, volume: -16 }),
  };
  for (const synth of Object.values(bass)) synth.connect(bassOut);

  // The chords: supersaw stabs, plucked stabs, a marimba and soft electric keys.
  const chordBus = sendBoth(new Tone.Gain(1).connect(duck), 0.6, 0.2);
  const marimba = (volume: number) => new Tone.PolySynth(Tone.FMSynth, {
    harmonicity: 4, modulationIndex: 2.2, oscillator: { type: 'sine' }, modulation: { type: 'sine' },
    envelope: { attack: 0.001, decay: 0.55, sustain: 0, release: 0.4 }, modulationEnvelope: { attack: 0.001, decay: 0.12, sustain: 0, release: 0.1 }, volume,
  });
  const chords: Record<SongColour, Tone.PolySynth> = {
    red: new Tone.PolySynth(Tone.Synth, { oscillator: { type: 'fatsawtooth', count: 3, spread: 28 }, envelope: { attack: 0.004, decay: 0.22, sustain: 0, release: 0.15 }, volume: -6 }),
    yellow: new Tone.PolySynth(Tone.Synth, { oscillator: { type: 'fatsquare', count: 2, spread: 12 }, envelope: { attack: 0.002, decay: 0.16, sustain: 0, release: 0.1 }, volume: -3 }),
    green: marimba(-9),
    blue: new Tone.PolySynth(Tone.FMSynth, {
      harmonicity: 1, modulationIndex: 3.2, oscillator: { type: 'sine' }, modulation: { type: 'sine' },
      envelope: { attack: 0.003, decay: 2.6, sustain: 0.25, release: 1.4 }, modulationEnvelope: { attack: 0.002, decay: 0.7, sustain: 0.1, release: 0.6 }, volume: -10,
    }),
  };
  const chordTone = new Tone.Filter({ type: 'lowpass', frequency: 2600, rolloff: -12 }).connect(chordBus);
  chords.red.connect(chordTone);
  chords.yellow.connect(chordTone);
  chords.green.connect(chordBus);
  chords.blue.connect(chordBus);

  // The tune: a square arpeggio, a bright pluck, the marimba again, and a soft bell.
  const tuneBus = sendBoth(new Tone.Gain(1).connect(duck), 0.5, 0.7);
  const tuneTone = new Tone.Filter({ type: 'lowpass', frequency: 3200 }).connect(tuneBus);
  const tune: Record<SongColour, Tone.PolySynth> = {
    red: new Tone.PolySynth(Tone.Synth, { oscillator: { type: 'square' }, envelope: { attack: 0.002, decay: 0.12, sustain: 0, release: 0.05 }, volume: -16 }),
    yellow: new Tone.PolySynth(Tone.Synth, { oscillator: { type: 'triangle' }, envelope: { attack: 0.002, decay: 0.35, sustain: 0.08, release: 0.2 }, volume: -14 }),
    green: marimba(-8),
    blue: new Tone.PolySynth(Tone.FMSynth, {
      harmonicity: 3.01, modulationIndex: 5, oscillator: { type: 'sine' }, modulation: { type: 'sine' },
      envelope: { attack: 0.002, decay: 1.6, sustain: 0, release: 1.2 }, modulationEnvelope: { attack: 0.002, decay: 0.25, sustain: 0, release: 0.2 }, volume: -8,
    }),
  };
  for (const synth of Object.values(tune)) synth.connect(tuneTone);

  // Things from the room: a glassy ring, a soft thump, a snap, a plucked bounce, and a boing.
  const thingBus = sendBoth(new Tone.Gain(1).connect(duck), 0.5, 0.4);
  const ring = new Tone.PolySynth(Tone.FMSynth, {
    harmonicity: 5.07, modulationIndex: 8, oscillator: { type: 'sine' }, modulation: { type: 'sine' },
    envelope: { attack: 0.001, decay: 1.1, sustain: 0, release: 0.8 }, modulationEnvelope: { attack: 0.001, decay: 0.25, sustain: 0, release: 0.2 }, volume: -6,
  }).connect(thingBus);
  const thumpTone = new Tone.Filter({ type: 'lowpass', frequency: 900 }).connect(thingBus);
  const thump = new Tone.MembraneSynth({ pitchDecay: 0.08, octaves: 3, envelope: { attack: 0.002, decay: 0.32, sustain: 0, release: 0.1 }, volume: -10 }).connect(thumpTone);
  const snapTone = new Tone.Filter({ type: 'bandpass', frequency: 2600, Q: 3 }).connect(thingBus);
  const snap = new Tone.NoiseSynth({ noise: { type: 'white' }, envelope: { attack: 0.001, decay: 0.03, sustain: 0, release: 0.01 }, volume: 2 }).connect(snapTone);
  const snapClick = new Tone.Synth({ oscillator: { type: 'triangle' }, envelope: { attack: 0.001, decay: 0.015, sustain: 0, release: 0.01 }, volume: -6 }).connect(thingBus);
  const bounce = new Tone.PluckSynth({ attackNoise: 1.2, dampening: 3800, resonance: 0.94, volume: -2 }).connect(thingBus);
  const mystery = new Tone.Synth({ oscillator: { type: 'sine' }, envelope: { attack: 0.005, decay: 0.3, sustain: 0.2, release: 0.15 }, volume: -12 }).connect(thingBus);

  // The sweep that announces a new colour or part.
  const riserFilter = new Tone.Filter({ type: 'bandpass', frequency: 300, Q: 2 }).connect(master);
  sendBoth(riserFilter, 0.6, 0);
  const riser = new Tone.NoiseSynth({ noise: { type: 'pink' }, envelope: { attack: 1, decay: 0.05, sustain: 1, release: 0.3 }, volume: -18 }).connect(riserFilter);

  return {
    master, tone, reverb, reverbSend, delaySend, delay, duck, drive,
    kick, snare, snareBody, clap, hat, openHat, shaker, perc, crash,
    bass, chords, tune, ring, thump, snap, snapClick, bounce, mystery, riser, riserFilter,
  };
}
