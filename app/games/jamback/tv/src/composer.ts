// The song, as notes: given what the band holds, the colour and the part, which hits fall in a bar. Pure and
// deterministic, so a replay of the same bars always plays the same song; the engine only turns hits into sound.
import type { BandSlot, JambackDirection, SongColour, ThingSound, ThingStep } from '#shared/protocol.ts';
import { rowIndex } from '#games/jamback/jamback.ts';

export const STEPS = 16;

export type Voice =
  | 'kick' | 'snare' | 'clap' | 'hat' | 'open-hat' | 'shaker' | 'perc' | 'crash'
  | 'bass' | 'chords' | 'tune' | ThingSound;
// `step` may fall between sixteenths for rolls; `steps` is how long a note holds; `glide` slides into the note.
export type Hit = { slot: BandSlot; voice: Voice; step: number; notes: number[]; velocity: number; steps: number; glide?: 'glide' };

// One rhythm per bar as sixteen characters: `x` a full hit, `o` a soft one, anything else a rest.
type Pattern = string;
type BassNote = 'root' | 'octave' | 'fifth';

export type Style = {
  bpm: number;
  // How late the off-beat sixteenths fall, as a share of a sixteenth: 0 is straight, 0.33 a heavy shuffle.
  swing: number;
  // Four bars of chords as MIDI notes, the bass's root for each bar, and the notes the tune may use.
  chords: number[][]; roots: number[]; scale: number[];
  kick: Pattern; snare: Pattern; clap: Pattern; hat: Pattern; openHat: Pattern; shaker: Pattern; perc: Pattern;
  bass: Pattern; bassNotes: BassNote[]; bassSteps: number; glide: 'glide' | 'straight';
  chordHits: Pattern; chordSteps: number;
  // `arp` runs up and down the chord; `melody` is a tune made from the scale.
  tune: 'arp' | 'melody'; tuneRhythm: Pattern; tuneSteps: number;
};

// MIDI note numbers by name, so the chords below read as music.
const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const FLATS: Record<string, string> = { Db: 'C#', Eb: 'D#', Gb: 'F#', Ab: 'G#', Bb: 'A#' };
export function midi(name: string): number {
  const [, letter, octave] = /^([A-G][b#]?)(-?\d)$/.exec(name) ?? [];
  const index = NOTE_NAMES.indexOf(FLATS[letter] ?? letter);
  if (index < 0) throw new Error(`Not a note: ${name}`);
  return 12 * (Number(octave) + 1) + index;
}
const notes = (names: string) => names.split(' ').map(midi);
// A scale over two octaves from `from`, by semitone steps within one octave.
const scale = (from: string, steps: number[]) => [0, 12].flatMap(octave => steps.map(step => midi(from) + octave + step));
const MINOR_PENTATONIC = [0, 3, 5, 7, 10];
const MAJOR_PENTATONIC = [0, 2, 4, 7, 9];

export const STYLES: Record<SongColour, Style> = {
  // Fast and loud: four to the floor, off-beat hats and bass, a rolling arpeggio, in F minor.
  red: {
    bpm: 124, swing: 0,
    chords: [notes('F3 Ab3 C4 Eb4 G4'), notes('Db3 F3 Ab3 C4'), notes('Ab3 C4 Eb4 G4'), notes('G3 Bb3 Eb4 F4')],
    roots: notes('F2 Db2 Ab1 Eb2'), scale: scale('F4', MINOR_PENTATONIC),
    kick: 'x...x...x...x...', snare: '................', clap: '....x.......x...',
    hat: '.o.o.o.o.o.o.o.o', openHat: '..x...x...x...x.', shaker: '................', perc: '................',
    bass: '..x...x...x..xx.', bassNotes: ['root', 'root', 'root', 'octave', 'root'], bassSteps: 1.5, glide: 'straight',
    chordHits: 'x..x..x...x..x..', chordSteps: 1,
    tune: 'arp', tuneRhythm: 'xoxoxoxoxoxoxoxo', tuneSteps: 1,
  },
  // Bright and bouncy: a funky disco groove in C major with plucked chords and a hook.
  yellow: {
    bpm: 112, swing: 0.12,
    chords: [notes('F3 A3 C4 E4 G4'), notes('E3 G3 B3 D4'), notes('D3 F3 A3 C4 E4'), notes('C3 E3 G3 B3 D4')],
    roots: notes('F2 E2 D2 C2'), scale: scale('C5', MAJOR_PENTATONIC),
    kick: 'x.....x.x.....x.', snare: '....x.......x...', clap: '............x...',
    hat: 'x.ox.oxox.ox.oxo', openHat: '..............x.', shaker: '................', perc: '................',
    bass: 'x..o..x.x..o.o..', bassNotes: ['root', 'octave', 'root', 'root', 'octave', 'fifth'], bassSteps: 1, glide: 'straight',
    chordHits: '..x..x....x..x..', chordSteps: 1,
    tune: 'melody', tuneRhythm: 'x..x..x.x...x...', tuneSteps: 2,
  },
  // Woody and swinging: boom-bap drums with a heavy shuffle, marimba and shakers, in D dorian.
  green: {
    bpm: 94, swing: 0.3,
    chords: [notes('D3 F3 A3 C4 E4'), notes('G3 B3 D4 F4 A4'), notes('D3 F3 A3 C4 E4'), notes('F3 A3 C4 E4')],
    roots: notes('D2 G2 D2 F2'), scale: scale('D4', MINOR_PENTATONIC),
    kick: 'x.......x.x.....', snare: '....x.......x...', clap: '................',
    hat: 'x.x.x.x.x.x.x.xo', openHat: '................', shaker: 'oooooooooooooooo', perc: '...x..x....x..x.',
    bass: 'x.....x.x..o....', bassNotes: ['root', 'root', 'octave', 'fifth'], bassSteps: 2, glide: 'straight',
    chordHits: 'x.x...x.x.x...x.', chordSteps: 2,
    tune: 'melody', tuneRhythm: 'x.xx..x.x.x..x..', tuneSteps: 2,
  },
  // Slow and dreamy: half-time drums with rolling hats, a deep sliding bass and soft keys, in A minor.
  blue: {
    bpm: 76, swing: 0.08,
    chords: [notes('A3 C4 E4 G4 B4'), notes('F3 A3 C4 E4'), notes('E3 G3 B3 C4'), notes('D3 G3 B3 E4')],
    roots: notes('A1 F1 C2 G1'), scale: scale('A4', MINOR_PENTATONIC),
    kick: 'x.........x.....', snare: '........x.......', clap: '........x.......',
    hat: 'x.x.x.x.x.x.x.x.', openHat: '................', shaker: '................', perc: '................',
    bass: 'x.........x..x..', bassNotes: ['root', 'root', 'octave'], bassSteps: 6, glide: 'glide',
    chordHits: 'x...............', chordSteps: 16,
    tune: 'melody', tuneRhythm: 'x.....x...x.....', tuneSteps: 4,
  },
};

// How each kind of thing plays: its rhythm, and which notes it takes.
const THING_RHYTHMS: Record<ThingSound, Pattern> = {
  ring: '..x.....x.x.....',
  thump: 'x......x..x.....',
  snap: '...x...x...x..x.',
  bounce: 'x.x...x.x...x...',
  mystery: '......x.......x.',
};

const strength = (mark: string) => (mark === 'x' ? 1 : mark === 'o' ? 0.55 : 0);
const steps = (pattern: Pattern) => [...pattern].flatMap((mark, step) => (strength(mark) ? [{ step, velocity: strength(mark) }] : []));

// A small seeded random number generator (mulberry32), so a round's tunes can be replayed.
export function random(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// The tune is a phrase of four bars, written fresh every eight: a motif, the motif again, a variation,
// and an answer that comes home to the chord's root.
const PHRASE_BARS = 8;
export function tuneNotes(style: Style, bar: number, seed: number): number[] {
  const rhythm = steps(style.tuneRhythm);
  const motifBar = bar % 4 === 1 ? 0 : bar % 4;
  const rand = random(seed * 7919 + Math.floor(bar / PHRASE_BARS) * 104729 + motifBar * 31);
  const chord = style.chords[bar % 4].map(note => note % 12);
  let degree = Math.floor(style.scale.length / 2) - 1 + Math.floor(rand() * 3);
  const out: number[] = [];
  for (const [index, { step }] of rhythm.entries()) {
    const last = index === rhythm.length - 1;
    if (last && bar % 4 === 3) {
      // The answer ends on the nearest chord root.
      const from = style.scale[degree];
      const roots = style.scale.filter(note => note % 12 === style.roots[bar % 4] % 12);
      out.push(roots.reduce((best, note) => (Math.abs(note - from) < Math.abs(best - from) ? note : best), roots[0] ?? from));
      continue;
    }
    // Mostly steps of one or two, sometimes a leap; on the beat, prefer a note of the chord.
    const move = [-2, -1, -1, 1, 1, 2, 3, -3][Math.floor(rand() * 8)];
    degree = Math.max(0, Math.min(style.scale.length - 1, degree + move));
    if (step % 4 === 0 && !chord.includes(style.scale[degree] % 12)) {
      const nearby = [degree - 1, degree + 1].find(d => d >= 0 && d < style.scale.length && chord.includes(style.scale[d] % 12));
      if (nearby !== undefined) degree = nearby;
    }
    out.push(style.scale[degree]);
  }
  return out;
}

// Up and down the chord, an octave above it.
function arpNotes(style: Style, bar: number, count: number): number[] {
  const chord = style.chords[bar % 4].map(note => note + 12);
  const path = [...chord, ...chord.slice(1, -1).reverse()];
  return Array.from({ length: count }, (_, i) => path[i % path.length]);
}

const bassNote = (style: Style, bar: number, kind: BassNote) =>
  style.roots[bar % 4] + (kind === 'octave' ? 12 : kind === 'fifth' ? 7 : 0);

// The chord tones of the bar within the tune's range, for things that ring.
function chordInScale(style: Style, bar: number): number[] {
  const tones = style.chords[bar % 4].map(note => note % 12);
  const inRange = style.scale.filter(note => tones.includes(note % 12));
  return inRange.length ? inRange : style.scale;
}

// Which note a thing plays for its `n`th hit.
function thingNote(sound: ThingSound, style: Style, bar: number, n: number): number {
  const tones = chordInScale(style, bar);
  return sound === 'ring' ? tones[(n * 2 + bar) % tones.length] + 12
    : sound === 'bounce' ? style.scale[(n + bar) % style.scale.length]
    : sound === 'thump' ? style.roots[bar % 4] + 24
    : sound === 'mystery' ? tones[0]
    : 0;
}

function thingHits(slot: 'thing-1' | 'thing-2', row: ThingStep[], style: Style, bar: number): Hit[] {
  const [only] = row;
  if (row.length === 1 && only !== 'rest') {
    // A single thing plays its own rhythm; the second thing a beat later, so two things interlock.
    const offset = slot === 'thing-2' ? 4 : 0;
    return steps(THING_RHYTHMS[only]).map(({ step, velocity }, n): Hit => ({
      slot, voice: only, step: (step + offset) % STEPS, notes: [thingNote(only, style, bar, n)], velocity: velocity * 0.9, steps: only === 'ring' ? 4 : 1,
    }));
  }
  // A row plays one step per eighth note, left to right, and carries on across the bar line.
  const hits: Hit[] = [];
  for (let eighth = 0; eighth < STEPS / 2; eighth++) {
    const index = rowIndex(row, bar, eighth);
    const sound = row[index];
    if (sound === 'rest') continue;
    // The first thing in the row leans on its beat a little, so the row's start can be heard.
    hits.push({ slot, voice: sound, step: eighth * 2, notes: [thingNote(sound, style, bar, index)], velocity: index === 0 ? 0.95 : 0.75, steps: sound === 'ring' ? 2 : 1 });
  }
  return hits;
}

// `barInPart` counts bars since the part began, for the crash that opens a chorus and the build in a break.
export function composeBar(box: Pick<JambackDirection, 'colour' | 'part' | 'slots' | 'things'>, bar: number, barInPart: number, seed: number): Hit[] {
  const style = STYLES[box.colour];
  const on = (slot: BandSlot) => box.slots[slot] === 'on';
  const hits: Hit[] = [];
  const drum = (voice: Voice, pattern: Pattern, scale = 1) => {
    for (const { step, velocity } of steps(pattern)) hits.push({ slot: 'beat', voice, step, notes: [], velocity: velocity * scale, steps: 1 });
  };
  const breaking = box.part === 'break';
  const chorus = box.part === 'chorus';

  if (on('beat')) {
    if (breaking) {
      // A break drops the kick; every fourth bar the snare builds back up towards the return.
      if (barInPart % 4 === 3) drum('snare', 'x.x.x.x.xxxxxxxx', 0.7);
      drum('hat', style.hat, 0.6);
    } else {
      drum('kick', style.kick);
      drum('snare', style.snare);
      drum('clap', style.clap);
      drum('hat', style.hat, chorus ? 1 : 0.8);
      drum('open-hat', chorus && style.openHat.trim() === '................' ? '..x...x...x...x.' : style.openHat);
      drum('shaker', style.shaker);
      drum('perc', style.perc);
      if (chorus && barInPart === 0) hits.push({ slot: 'beat', voice: 'crash', step: 0, notes: [], velocity: 1, steps: 16 });
      // The slow song's hats roll at the end of every second bar.
      if (box.colour === 'blue' && bar % 2 === 1) {
        for (const step of [13, 13.5, 14, 14.333, 14.667, 15, 15.25, 15.5, 15.75]) hits.push({ slot: 'beat', voice: 'hat', step, notes: [], velocity: 0.5, steps: 0.25 });
      }
    }
  }

  if (on('bass') && !breaking) {
    for (const [i, { step, velocity }] of steps(style.bass).entries()) {
      const kind = style.bassNotes[i % style.bassNotes.length];
      const glide = style.glide === 'glide' && kind === 'octave' ? 'glide' as const : undefined;
      hits.push({ slot: 'bass', voice: 'bass', step, notes: [bassNote(style, bar, kind)], velocity, steps: style.bassSteps, ...(glide ? { glide } : {}) });
    }
  }

  if (on('chords')) {
    // In a break the chords hold for the whole bar, like a pad.
    const pattern = breaking ? 'x...............' : style.chordHits;
    const length = breaking ? STEPS : style.chordSteps;
    for (const { step, velocity } of steps(pattern)) hits.push({ slot: 'chords', voice: 'chords', step, notes: style.chords[bar % 4], velocity: velocity * (chorus ? 1 : 0.85), steps: length });
  }

  if (on('tune')) {
    const rhythm = steps(style.tuneRhythm);
    const pitches = style.tune === 'arp' ? arpNotes(style, bar, rhythm.length) : tuneNotes(style, bar, seed);
    for (const [i, { step, velocity }] of rhythm.entries()) {
      // The chorus doubles the tune an octave up.
      const notes = chorus ? [pitches[i], pitches[i] + 12] : [pitches[i]];
      hits.push({ slot: 'tune', voice: 'tune', step, notes, velocity: breaking ? velocity * 0.6 : velocity, steps: style.tuneSteps });
    }
  }

  for (const slot of ['thing-1', 'thing-2'] as const) {
    const row = box.things[slot];
    if (row && on(slot)) hits.push(...thingHits(slot, row, style, bar));
  }
  return hits.sort((a, b) => a.step - b.step);
}

// Seconds per sixteenth, and how late a swung off-beat lands.
export const stepSeconds = (bpm: number) => 60 / bpm / 4;
export function stepTime(style: Style, step: number): number {
  const swung = Number.isInteger(step) && step % 2 === 1 ? style.swing : 0;
  return (step + swung) * stepSeconds(style.bpm);
}
