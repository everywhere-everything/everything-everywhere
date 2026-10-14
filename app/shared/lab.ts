// The lab (docs/proposals/lab.md): the TV tries one experiment at a time, driven from the director's Dev lab page.
import type { DeviceKind } from './capabilities.ts';
import type { DualSenseOutput, MicLed, TriggerEffect } from './dualsense.ts';
import { LANGUAGES, type Language } from './i18n.ts';
import { isPhrase } from './phrases.ts';
import type { VoiceEngine } from './protocol.ts';

export const LAB_PATH = '/tv/lab/';

export const EXPERIMENTS = ['controllers', 'preflight-sound'] as const;
export type Experiment = typeof EXPERIMENTS[number];
export const EXPERIMENT_TITLES: Record<Experiment, string> = { controllers: 'Controllers', 'preflight-sound': 'Preflight and sound' };

// Every kind of device has a part in the lab (decision 86): the experiment that tries it, or what is still to build.
export type LabPart = { state: 'built'; experiment: Experiment } | { state: 'todo'; plan: string };
export const LAB_DEVICES: Record<DeviceKind, LabPart> = {
  tv: { state: 'built', experiment: 'preflight-sound' },
  pi: { state: 'built', experiment: 'preflight-sound' },
  dualsense: { state: 'built', experiment: 'controllers' },
  gamepad: { state: 'built', experiment: 'controllers' },
  keyboard: { state: 'todo', plan: 'every key the TV receives, with the keys the games use marked' },
  mouse: { state: 'todo', plan: 'a pointer trail and clicks on the TV' },
  phone: { state: 'todo', plan: 'tilt, touch, vibration, camera colour and object boxes, and the delay to the TV' },
  'pico-panel': { state: 'todo', plan: 'every press on the TV, each light set from the Dev lab page' },
  'stream-deck': { state: 'todo', plan: 'every key press on the TV, a colour, word or picture on any key' },
  'music-keyboard': { state: 'todo', plan: 'notes, knobs, pedals and bend live on the TV against the learnt profile' },
  wiim: { state: 'todo', plan: 'play, pause, volume, and the delay between asking and hearing' },
  webcam: { state: 'todo', plan: 'the live picture on the TV, never kept, once a webcam is wired up' },
  printer: { state: 'todo', plan: 'page layouts previewed on the TV and printed' },
  scanner: { state: 'todo', plan: 'a scan shown on the TV, discarded unless a parent keeps it' },
  parent: { state: 'todo', plan: 'the confirmations a parent stands in for, without a round' },
};

// A sound the Dev lab page asks the TV to play. A phrase is one of the narrator's fixed sentences, in the language and
// with the voice the Dev lab page chose rather than the family's settings.
export type LabSound =
  | { kind: 'tune' } | { kind: 'finale' }
  | { kind: 'phrase'; id: string; language: Language; engine: VoiceEngine };
// `n` grows with every sound asked for, so the same sound twice still plays twice.
export type LabCue = { n: number; sound: LabSound };

// `pad` is what every DualSense on the TV shows while the controllers experiment is open.
export type Lab = { experiment: Experiment; pad: DualSenseOutput; cue: LabCue | null };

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
