// The lab (docs/proposals/lab.md): the TV tries one experiment at a time, driven from the director's Dev lab page.
import type { DeviceKind } from './capabilities.ts';
import type { DualSenseOutput, MicLed, TriggerEffect } from './dualsense.ts';
import { LANGUAGES, type Language } from './i18n.ts';
import { isPhrase } from './phrases.ts';
import { FETCH_OBJECTS, PART_COLOURS, SEATS, USUAL_LOOK } from './protocol.ts';
import type { FetchObject, Game, Look, PartColour, Seat, VoiceEngine } from './protocol.ts';

export const LAB_PATH = '/tv/lab/';

export const EXPERIMENTS = [
  'controllers', 'preflight-sound', 'screen', 'visuals', 'listening', 'keyboard-mouse', 'phone', 'pico-panel', 'stream-deck',
  'music-keyboard', 'speaker', 'webcam', 'printer', 'scanner', 'parent', 'live-picture',
] as const;
export type Experiment = typeof EXPERIMENTS[number];
export const EXPERIMENT_TITLES: Record<Experiment, string> = {
  controllers: 'Controllers', 'preflight-sound': 'Preflight and sound', screen: 'TV screen', visuals: 'Scenes and looks',
  listening: 'Listening', 'keyboard-mouse': 'Keyboard and mouse', phone: 'Phones', 'pico-panel': 'Pico button panel',
  'stream-deck': 'Stream Deck', 'music-keyboard': 'Music keyboard', speaker: 'Spotify speaker', webcam: 'Webcam',
  printer: 'Printer', scanner: 'Scanner', parent: 'Parent stand-in', 'live-picture': 'Live picture from a phone',
};

// Every kind of device has a part in the lab (decision 86): the experiment that tries it, or what is still to build.
export type LabPart = { state: 'built'; experiment: Experiment } | { state: 'todo'; plan: string };
export const LAB_DEVICES: Record<DeviceKind, LabPart> = {
  tv: { state: 'built', experiment: 'screen' },
  pi: { state: 'built', experiment: 'preflight-sound' },
  dualsense: { state: 'built', experiment: 'controllers' },
  gamepad: { state: 'built', experiment: 'controllers' },
  keyboard: { state: 'built', experiment: 'keyboard-mouse' },
  mouse: { state: 'built', experiment: 'keyboard-mouse' },
  phone: { state: 'built', experiment: 'phone' },
  'pico-panel': { state: 'built', experiment: 'pico-panel' },
  'stream-deck': { state: 'built', experiment: 'stream-deck' },
  'music-keyboard': { state: 'built', experiment: 'music-keyboard' },
  wiim: { state: 'built', experiment: 'speaker' },
  webcam: { state: 'built', experiment: 'webcam' },
  printer: { state: 'built', experiment: 'printer' },
  scanner: { state: 'built', experiment: 'scanner' },
  parent: { state: 'built', experiment: 'parent' },
};

// The devices an experiment tries; `always` is for the TV and the Pi, which every Machine Room has, and for what
// needs no device. The Dev lab page offers an experiment only when one of its devices is set up.
export const EXPERIMENT_NEEDS: Record<Experiment, readonly DeviceKind[] | 'always'> = {
  controllers: ['dualsense', 'gamepad'], 'preflight-sound': 'always', screen: 'always', visuals: 'always', listening: ['dualsense'],
  'keyboard-mouse': ['keyboard', 'mouse'], phone: ['phone'], 'pico-panel': ['pico-panel'], 'stream-deck': ['stream-deck'],
  'music-keyboard': ['music-keyboard'], speaker: ['wiim'], webcam: ['webcam'], printer: ['printer'], scanner: ['scanner'], parent: 'always',
  'live-picture': ['phone'],
};

// A device is set up when the family listed it in the inventory or it is connected now.
export function setUpKinds(inventory: { items: { kind: DeviceKind; count: number }[] }, connected: Partial<Record<DeviceKind, number>>): Set<DeviceKind> {
  const kinds = new Set<DeviceKind>(['tv', 'pi', 'parent']);
  for (const item of inventory.items) if (item.count > 0) kinds.add(item.kind);
  for (const [kind, count] of Object.entries(connected)) if (count) kinds.add(kind as DeviceKind);
  return kinds;
}

export function offeredExperiments(setUp: Set<DeviceKind>): Experiment[] {
  return EXPERIMENTS.filter(experiment => {
    const needs = EXPERIMENT_NEEDS[experiment];
    return needs === 'always' || needs.some(kind => setUp.has(kind));
  });
}

// A sound the Dev lab page asks the TV to play. A phrase is one of the narrator's fixed sentences, in the language and
// with the voice the Dev lab page chose rather than the family's settings.
export type LabSound =
  | { kind: 'tune' } | { kind: 'finale' }
  | { kind: 'phrase'; id: string; language: Language; engine: VoiceEngine };
// `n` grows with every sound asked for, so the same sound twice still plays twice.
export type LabCue = { n: number; sound: LabSound };

// What the TV screen shows: its edges and safe area, colour bars, every world side by side, or a moving bar.
export const SCREEN_TESTS = ['edges', 'colours', 'worlds', 'motion'] as const;
export type ScreenTest = typeof SCREEN_TESTS[number];

// A game's scene under a look of the lab's own; the family's look stays as it is. Madscan has no drawn scene: its
// picture is the live one from a phone.
export const SCENES = ['platformer', 'firefly', 'cockpit', 'jamback'] as const satisfies readonly Game[];
export type Scene = typeof SCENES[number];
export type Visual = { scene: Scene; look: Look };

// What a Stream Deck key shows in the lab: nothing, a colour filling the key, or one of the deck's pictures.
// The deck's keys are drawn without fonts, so there are no words.
export const DECK_PICTURES = ['start', 'stop', 'horn', 'release', 'rain', 'owl', 'swap', 'rocket', 'jar', 'box', 'flag'] as const;
export type DeckPicture = typeof DECK_PICTURES[number];
export type DeckKey = { kind: 'blank' } | { kind: 'fill'; colour: string } | { kind: 'picture'; picture: DeckPicture };
// Room for the largest Stream Deck's keys; a smaller deck uses the first ones.
export const MAX_DECK_KEYS = 32;
export type DeckLab = { keys: DeckKey[]; brightness: number };

// The Pico panel's light strip, and `buzz`, which grows each time the Dev lab page asks for the vibration motor.
export const PICO_PATTERNS = ['off', 'solid', 'blink', 'chase'] as const;
export type PicoPattern = typeof PICO_PATTERNS[number];
export type PicoLab = { colour: string; pattern: PicoPattern; buzz: number };

export const PAGE_LAYOUTS = ['test', 'drawing', 'cards', 'anchor-cards'] as const;
export type PageLayout = typeof PAGE_LAYOUTS[number];
export const PAGE_TITLES: Record<PageLayout, string> = { test: 'Test page', drawing: 'Drawing sheet', cards: 'Cards to cut out', 'anchor-cards': 'Madscan cards 1 and 2' };

// What the parent is asked to confirm, as when a parent stands in for a camera. `n` grows with each ask; the answer
// stays with the ask until the next one.
export type ParentAnswer = 'waiting' | 'yes' | 'no';
export type ParentAsk = ({ kind: 'colour'; colour: PartColour } | { kind: 'object'; object: FetchObject }) & { n: number; answer: ParentAnswer };

export type Lab = {
  experiment: Experiment;
  // What every DualSense on the TV shows while the controllers experiment is open.
  pad: DualSenseOutput;
  cue: LabCue | null;
  screen: ScreenTest;
  visual: Visual;
  deck: DeckLab;
  pico: PicoLab;
  // Grows each time the Dev lab page asks the phones to vibrate, or the TV to listen for a few seconds.
  phoneBuzz: number;
  listen: number;
  // Grows each time the Dev lab page asks the TV to time the live picture's delay.
  pictureDelay: number;
  webcam: 'on' | 'off';
  page: PageLayout;
  ask: ParentAsk | null;
};

export const BLANK_KEYS: DeckKey[] = Array.from({ length: MAX_DECK_KEYS }, () => ({ kind: 'blank' }));

export function openLab(experiment: Experiment, pad: DualSenseOutput): Lab {
  return {
    experiment, pad, cue: null, screen: 'edges', visual: { scene: 'cockpit', look: USUAL_LOOK },
    deck: { keys: BLANK_KEYS, brightness: 70 }, pico: { colour: '#3050ff', pattern: 'solid', buzz: 0 },
    phoneBuzz: 0, listen: 0, pictureDelay: 0, webcam: 'off', page: 'test', ask: null,
  };
}

// What phones report in the lab: how they are tilted, where they are touched, what their camera sees, and how long a
// message takes to reach the Pi and come back. Only names and numbers: no picture leaves the phone.
export type PhoneReport =
  | { kind: 'tilt'; sideways: number; forwards: number }
  | { kind: 'touch'; x: number; y: number; fingers: number }
  | { kind: 'colour'; colour: PartColour | null; rgb: [number, number, number] }
  | { kind: 'object'; label: string | null; object: FetchObject | null; score: number }
  | { kind: 'ping'; id: number }
  | { kind: 'delay'; ms: number };

// What the server tells the TV and the Dev lab page as it happens.
export type LabEvent =
  | { source: 'pico-panel'; colour: PartColour }
  | { source: 'stream-deck'; key: number }
  | { source: 'music-keyboard'; bytes: number[] }
  | { source: 'phone'; seat: Seat | null; report: PhoneReport }
  | { source: 'speaker'; step: 'answered' | 'playing' | 'gave-up' | 'not-set-up'; ms: number }
  | { source: 'parent'; ask: ParentAsk; ms: number }
  // The live picture's connection details, between one phone and the TV; never shown to the Dev lab page.
  | { source: 'live-picture'; signal: PictureSignal }
  // The Pi's answer to each Dev lab button: what it did, or why nothing could happen.
  | { source: 'dev-lab'; outcome: LabOutcome; text: string }
  // What the TV did, in its own words: a sound played or failed, the webcam started, what was heard.
  | { source: 'tv'; text: string };
export type LabOutcome = 'done' | 'not-possible';

// How a phone and the TV find each other for the live picture (decision 91). The picture goes straight from the phone
// to the TV over WebRTC; the Pi only passes these on, and never sees the picture.
export type PictureSignal =
  | { kind: 'offer' | 'answer'; sdp: string }
  | { kind: 'candidate'; candidate: string; mid: string | null; line: number | null }
  | { kind: 'hang-up' };
const MAX_SDP = 20_000;
const MAX_CANDIDATE = 500;
export const MAX_TV_NOTE = 160;

const unit = (value: unknown): number | undefined => (typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : undefined);
const byte = (value: unknown): number | undefined => (typeof value === 'number' && Number.isFinite(value) ? Math.round(Math.max(0, Math.min(255, value))) : undefined);
const record = (value: unknown): Record<string, unknown> | undefined => (typeof value === 'object' && value !== null ? value as Record<string, unknown> : undefined);

export function parseTriggerEffect(raw: unknown): TriggerEffect | undefined {
  const effect = record(raw);
  if (!effect) return undefined;
  if (effect.mode === 'off') return { mode: 'off' };
  const start = unit(effect.start);
  if (start === undefined) return undefined;
  if (effect.mode === 'resistance') {
    const force = unit(effect.force);
    return force === undefined ? undefined : { mode: 'resistance', start, force };
  }
  if (effect.mode === 'section') {
    const [end, force] = [unit(effect.end), unit(effect.force)];
    return end === undefined || force === undefined ? undefined : { mode: 'section', start, end: Math.max(start, end), force };
  }
  if (effect.mode === 'vibration') {
    const amplitude = unit(effect.amplitude);
    const frequency = byte(effect.frequency);
    return amplitude === undefined || frequency === undefined ? undefined : { mode: 'vibration', start, amplitude, frequency: Math.max(1, frequency) };
  }
  return undefined;
}

export function parsePadOutput(raw: unknown): DualSenseOutput | undefined {
  const output = record(raw);
  const rumble = record(output?.rumble);
  const lightbar = record(output?.lightbar);
  if (!output || !rumble || !lightbar) return undefined;
  const [left, right] = [unit(rumble.left), unit(rumble.right)];
  const [r, g, b] = [byte(lightbar.r), byte(lightbar.g), byte(lightbar.b)];
  const player = typeof output.player === 'number' && Number.isInteger(output.player) && output.player >= 0 && output.player <= 4 ? output.player : undefined;
  const micLed = (['off', 'on', 'pulse'] as const).find(item => item === output.micLed) as MicLed | undefined;
  const [l2, r2] = [parseTriggerEffect(output.l2), parseTriggerEffect(output.r2)];
  if (left === undefined || right === undefined || r === undefined || g === undefined || b === undefined || player === undefined || !micLed || !l2 || !r2) return undefined;
  return { rumble: { left, right }, lightbar: { r, g, b }, player, micLed, l2, r2 };
}

export function parseLabSound(raw: unknown): LabSound | undefined {
  const sound = record(raw);
  if (sound?.kind === 'tune' || sound?.kind === 'finale') return { kind: sound.kind };
  if (sound?.kind !== 'phrase' || typeof sound.id !== 'string' || !isPhrase(sound.id)) return undefined;
  const language = LANGUAGES.find(item => item === sound.language);
  const engine = (['elevenlabs', 'piper'] as const).find(item => item === sound.engine);
  return language && engine ? { kind: 'phrase', id: sound.id, language, engine } : undefined;
}

const HEX = /^#[0-9a-f]{6}$/;
export const hexColour = (value: unknown): string | undefined => (typeof value === 'string' && HEX.test(value.toLowerCase()) ? value.toLowerCase() : undefined);

export function parseDeckKey(raw: unknown): DeckKey | undefined {
  const key = record(raw);
  if (key?.kind === 'blank') return { kind: 'blank' };
  if (key?.kind === 'fill') {
    const colour = hexColour(key.colour);
    return colour ? { kind: 'fill', colour } : undefined;
  }
  const picture = DECK_PICTURES.find(item => item === key?.picture);
  return key?.kind === 'picture' && picture ? { kind: 'picture', picture } : undefined;
}

export function parsePhoneReport(raw: unknown): PhoneReport | undefined {
  const report = record(raw);
  const signed = (value: unknown, limit: number) => (typeof value === 'number' && Number.isFinite(value) ? Math.round(Math.max(-limit, Math.min(limit, value)) * 100) / 100 : undefined);
  switch (report?.kind) {
    case 'tilt': {
      const [sideways, forwards] = [signed(report.sideways, 180), signed(report.forwards, 180)];
      return sideways === undefined || forwards === undefined ? undefined : { kind: 'tilt', sideways, forwards };
    }
    case 'touch': {
      const [x, y] = [unit(report.x), unit(report.y)];
      const fingers = typeof report.fingers === 'number' && Number.isInteger(report.fingers) ? Math.max(0, Math.min(10, report.fingers)) : undefined;
      return x === undefined || y === undefined || fingers === undefined ? undefined : { kind: 'touch', x, y, fingers };
    }
    case 'colour': {
      const colour = PART_COLOURS.find(item => item === report.colour) ?? null;
      const rgb = Array.isArray(report.rgb) && report.rgb.length === 3 ? report.rgb.map(byte) : [];
      if ((report.colour !== null && !colour) || rgb.some(item => item === undefined) || rgb.length !== 3) return undefined;
      return { kind: 'colour', colour, rgb: rgb as [number, number, number] };
    }
    case 'object': {
      // The detector's own label, kept short and printable: it is a word like "teddy bear", never a picture.
      const label = typeof report.label === 'string' ? report.label.replace(/[^\p{L}\p{N} -]+/gu, '').trim().slice(0, 40) || null : null;
      const object = FETCH_OBJECTS.find(item => item === report.object) ?? null;
      const score = unit(report.score);
      return score === undefined ? undefined : { kind: 'object', label, object, score };
    }
    case 'ping': return typeof report.id === 'number' && Number.isInteger(report.id) && report.id >= 0 ? { kind: 'ping', id: report.id } : undefined;
    case 'delay': {
      const ms = typeof report.ms === 'number' && Number.isFinite(report.ms) ? Math.round(Math.max(0, Math.min(60_000, report.ms))) : undefined;
      return ms === undefined ? undefined : { kind: 'delay', ms };
    }
    default: return undefined;
  }
}

export function parsePictureSignal(raw: unknown): PictureSignal | undefined {
  const signal = record(raw);
  switch (signal?.kind) {
    case 'offer':
    case 'answer':
      return typeof signal.sdp === 'string' && signal.sdp.length <= MAX_SDP && signal.sdp.startsWith('v=0') ? { kind: signal.kind, sdp: signal.sdp } : undefined;
    case 'candidate': {
      // An empty candidate marks the end of the list.
      if (typeof signal.candidate !== 'string' || signal.candidate.length > MAX_CANDIDATE || (signal.candidate && !signal.candidate.startsWith('candidate:'))) return undefined;
      const mid = typeof signal.mid === 'string' && signal.mid.length <= 32 ? signal.mid : null;
      const line = typeof signal.line === 'number' && Number.isInteger(signal.line) && signal.line >= 0 && signal.line < 16 ? signal.line : null;
      return { kind: 'candidate', candidate: signal.candidate, mid, line };
    }
    case 'hang-up': return { kind: 'hang-up' };
    default: return undefined;
  }
}

export const isSeat = (value: unknown): value is Seat => SEATS.includes(value as Seat);
export const isScene = (value: unknown): value is Scene => SCENES.includes(value as Scene);
