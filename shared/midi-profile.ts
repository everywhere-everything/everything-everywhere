// What a music keyboard turns out to have. MIDI keyboards do not describe their keys or controls, so the Pi
// learns them by watching what is played: the lowest and highest keys, which controls take many values (knobs,
// faders, wheels) and which only on and off (buttons), pedals, pads, pitch bend and how hard keys are struck.
// The keyboard may also say its maker and model when asked (a MIDI identity request); many do not.

export type Seen = 'seen' | 'not-seen';
// Whether the keyboard makes sound when sent notes; only a person can tell, after the test chime.
export type Sound = 'unknown' | 'yes' | 'no';
export type Identity = { manufacturer: number[]; family: number; model: number; version: string };
export type ControlSeen = { number: number; values: number[] };
export type MidiProfile = {
  identity: Identity | null;
  // Distinct notes from the keys, and from drum pads (channel 10), in the order first played.
  notes: number[]; pads: number[];
  // Distinct velocities, a handful being enough to tell touch-sensitive keys from fixed ones.
  velocities: number[];
  controls: ControlSeen[];
  bend: Seen; aftertouch: Seen; programs: Seen;
  sound: Sound;
};

export type MidiEvent =
  | { kind: 'key'; channel: number; note: number; velocity: number }
  | { kind: 'control'; channel: number; number: number; value: number }
  | { kind: 'bend'; channel: number; value: number }
  | { kind: 'aftertouch'; channel: number }
  | { kind: 'program'; channel: number }
  | { kind: 'identity'; identity: Identity };

export const emptyProfile = (): MidiProfile => ({
  identity: null, notes: [], pads: [], velocities: [], controls: [], bend: 'not-seen', aftertouch: 'not-seen', programs: 'not-seen', sound: 'unknown',
});

// MIDI's universal "who are you?" message, to any device.
export const IDENTITY_REQUEST = [0xf0, 0x7e, 0x7f, 0x06, 0x01, 0xf7];
// Drum pads usually send on channel 10, counted from 0 here.
const PAD_CHANNEL = 9;
const KEEP_VELOCITIES = 8;
// A control that has taken this many different values is a knob, fader or wheel.
const KNOB_VALUES = 3;
const KEEP_CONTROL_VALUES = 8;
const MAX_CONTROLS = 64;

const hex = (value: number) => value.toString(16).padStart(2, '0');

// One message from the keyboard, or undefined for releases and anything not worth learning from.
export function readMessage(bytes: number[]): MidiEvent | undefined {
  const [status = 0, first = 0, second = 0] = bytes;
  if (status === 0xf0) return readIdentity(bytes);
  const type = status & 0xf0;
  const channel = status & 0x0f;
  if (type === 0x90 && second > 0) return { kind: 'key', channel, note: first, velocity: second };
  if (type === 0xb0) return { kind: 'control', channel, number: first, value: second };
  if (type === 0xe0) return { kind: 'bend', channel, value: (second << 7) | first };
  if (type === 0xa0 || type === 0xd0) return { kind: 'aftertouch', channel };
  if (type === 0xc0) return { kind: 'program', channel };
  return undefined;
}

// F0 7E <device> 06 02 <maker: one byte, or 00 and two more> <family: 2> <model: 2> <version: 4> F7.
function readIdentity(bytes: number[]): MidiEvent | undefined {
  if (bytes[1] !== 0x7e || bytes[3] !== 0x06 || bytes[4] !== 0x02) return undefined;
  const long = bytes[5] === 0;
  const manufacturer = bytes.slice(5, long ? 8 : 6);
  const rest = bytes.slice(long ? 8 : 6);
  if (rest.length < 9 || rest.slice(0, 8).some(byte => byte > 0x7f)) return undefined;
  return {
    kind: 'identity',
    identity: { manufacturer, family: rest[0] | (rest[1] << 7), model: rest[2] | (rest[3] << 7), version: rest.slice(4, 8).map(hex).join('') },
  };
}

const addDistinct = (list: number[], value: number, max = Infinity) => (list.includes(value) || list.length >= max ? list : [...list, value]);

// The profile after one more message; the same object back when nothing new was learnt.
export function learn(profile: MidiProfile, event: MidiEvent): MidiProfile {
  switch (event.kind) {
    case 'identity': return { ...profile, identity: event.identity };
    case 'key': {
      const pad = event.channel === PAD_CHANNEL;
      const notes = pad ? profile.notes : addDistinct(profile.notes, event.note);
      const pads = pad ? addDistinct(profile.pads, event.note) : profile.pads;
      const velocities = addDistinct(profile.velocities, event.velocity, KEEP_VELOCITIES);
      if (notes === profile.notes && pads === profile.pads && velocities === profile.velocities) return profile;
      return { ...profile, notes, pads, velocities };
    }
    case 'control': {
      const known = profile.controls.find(control => control.number === event.number);
      if (!known) return profile.controls.length >= MAX_CONTROLS ? profile : { ...profile, controls: [...profile.controls, { number: event.number, values: [event.value] }] };
      const values = addDistinct(known.values, event.value, KEEP_CONTROL_VALUES);
      if (values === known.values) return profile;
      return { ...profile, controls: profile.controls.map(control => (control === known ? { ...control, values } : control)) };
    }
    case 'bend': return profile.bend === 'seen' ? profile : { ...profile, bend: 'seen' };
    case 'aftertouch': return profile.aftertouch === 'seen' ? profile : { ...profile, aftertouch: 'seen' };
    case 'program': return profile.programs === 'seen' ? profile : { ...profile, programs: 'seen' };
  }
}

export type ControlKind = 'knob' | 'button' | 'pedal' | 'other';
// Sustain, portamento, sostenuto, soft and the like are pedals; bank select, data entry and the
// channel mode messages are not controls a player moves.
const PEDALS = [64, 65, 66, 67, 68, 69];
const NOT_PLAYED = [0, 6, 32, 38, 96, 97, 98, 99, 100, 101];
export function controlKind(control: ControlSeen): ControlKind {
  if (PEDALS.includes(control.number)) return 'pedal';
  if (NOT_PLAYED.includes(control.number) || control.number >= 120) return 'other';
  if (control.values.length >= KNOB_VALUES) return 'knob';
  if (control.values.every(value => value === 0 || value === 127)) return 'button';
  return 'other';
}

export const PEDAL_NAMES: Record<number, string> = { 64: 'sustain', 65: 'portamento', 66: 'sostenuto', 67: 'soft', 68: 'legato', 69: 'hold' };
// Makers that answer the identity request, by their MIDI manufacturer ID. Others are shown by their ID.
const MAKERS: Record<string, string> = {
  '40': 'Kawai', '41': 'Roland', '42': 'Korg', '43': 'Yamaha', '44': 'Casio', '47': 'Akai',
  '00000e': 'Alesis', '000105': 'M-Audio', '002029': 'Novation', '00206b': 'Arturia', '002109': 'Native Instruments',
};
export const makerName = (identity: Identity) => MAKERS[identity.manufacturer.map(hex).join('')] ?? `maker ${identity.manufacturer.map(hex).join(' ')}`;

// Keyboards come in these sizes; a span that matches one exactly is probably all the keys.
const SIZES = [25, 32, 37, 49, 61, 73, 76, 88];
const NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
export const noteName = (note: number) => `${NAMES[note % 12]}${Math.floor(note / 12) - 1}`;

export type KeyRange = { lowest: number; highest: number; span: number; size: 'matches' | 'at-least' };
export function keyRange(profile: MidiProfile): KeyRange | null {
  if (!profile.notes.length) return null;
  const lowest = Math.min(...profile.notes);
  const highest = Math.max(...profile.notes);
  const span = highest - lowest + 1;
  return { lowest, highest, span, size: SIZES.includes(span) ? 'matches' : 'at-least' };
}

export type Touch = 'unknown' | 'touch-sensitive' | 'fixed';
export function touch(profile: MidiProfile): Touch {
  if (profile.velocities.length >= 3) return 'touch-sensitive';
  // Several keys played and every one at the same velocity.
  if (profile.velocities.length === 1 && profile.notes.length + profile.pads.length >= 5) return 'fixed';
  return 'unknown';
}

// What has been learnt, in short lines for the director and the gamekeeper.
export function describeProfile(profile: MidiProfile): string[] {
  const lines: string[] = [];
  if (profile.identity) lines.push(`${makerName(profile.identity)}, model ${profile.identity.model}, firmware ${profile.identity.version}`);
  const range = keyRange(profile);
  if (range) {
    const where = `${noteName(range.lowest)} to ${noteName(range.highest)}`;
    lines.push(range.size === 'matches' ? `${range.span} keys (${where})` : `at least ${range.span} keys seen (${where})`);
  }
  if (profile.pads.length) lines.push(`${profile.pads.length} drum pad${profile.pads.length === 1 ? '' : 's'}`);
  const kinds = profile.controls.map(control => ({ control, kind: controlKind(control) }));
  const count = (kind: ControlKind) => kinds.filter(item => item.kind === kind).length;
  if (count('knob')) lines.push(count('knob') === 1 ? '1 knob, fader or wheel' : `${count('knob')} knobs, faders or wheels`);
  if (count('button')) lines.push(`${count('button')} button${count('button') === 1 ? '' : 's'}`);
  const pedals = kinds.filter(item => item.kind === 'pedal').map(item => PEDAL_NAMES[item.control.number]);
  if (pedals.length) lines.push(`${pedals.join(' and ')} pedal`);
  if (profile.bend === 'seen') lines.push('pitch bend wheel');
  if (profile.aftertouch === 'seen') lines.push('aftertouch (keys feel pressing harder)');
  if (profile.programs === 'seen') lines.push('program buttons');
  const touched = touch(profile);
  if (touched !== 'unknown') lines.push(touched === 'touch-sensitive' ? 'touch-sensitive keys' : 'keys without touch sensitivity');
  if (profile.sound !== 'unknown') lines.push(profile.sound === 'yes' ? 'makes its own sound' : 'makes no sound of its own');
  return lines;
}

// Anything read back from storage is checked, as the rest of the Pi's database is.
export function checkProfile(raw: unknown): MidiProfile {
  const profile = emptyProfile();
  if (typeof raw !== 'object' || raw === null) return profile;
  const value = raw as Record<string, unknown>;
  const midiNumbers = (list: unknown, max: number) => (Array.isArray(list) ? [...new Set(list.filter((item): item is number => Number.isInteger(item) && item >= 0 && item <= 127))].slice(0, max) : []);
  const seen = (item: unknown): Seen => (item === 'seen' ? 'seen' : 'not-seen');
  const identity = value.identity as Record<string, unknown> | null;
  return {
    identity: identity && Array.isArray(identity.manufacturer) && Number.isInteger(identity.family) && Number.isInteger(identity.model) && typeof identity.version === 'string'
      ? { manufacturer: midiNumbers(identity.manufacturer, 3), family: identity.family as number, model: identity.model as number, version: identity.version.slice(0, 8) }
      : null,
    notes: midiNumbers(value.notes, 128), pads: midiNumbers(value.pads, 128), velocities: midiNumbers(value.velocities, KEEP_VELOCITIES),
    controls: Array.isArray(value.controls)
      ? value.controls.flatMap(item => {
        const control = item as Record<string, unknown>;
        return Number.isInteger(control?.number) && (control.number as number) >= 0 && (control.number as number) <= 127
          ? [{ number: control.number as number, values: midiNumbers(control.values, KEEP_CONTROL_VALUES) }] : [];
      }).slice(0, MAX_CONTROLS)
      : [],
    bend: seen(value.bend), aftertouch: seen(value.aftertouch), programs: seen(value.programs),
    sound: value.sound === 'yes' || value.sound === 'no' ? value.sound : 'unknown',
  };
}
