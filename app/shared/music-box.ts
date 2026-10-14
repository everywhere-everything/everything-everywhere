// What the director, the storyteller, the phones and the TV's own keys can change in Music Box. The TV hears each
// change from the next bar; this only keeps the state everyone agrees on.
import { BAND_SLOTS, MAX_ROW, SONG_COLOURS, SONG_PARTS, THING_SLOTS, THING_SOUNDS } from './protocol.ts';
import type { BandSlot, MusicBoxDirection, SongColour, ThingSlot, ThingSound, ThingStep } from './protocol.ts';

// A round starts with only the beat, so the room never starts in silence and every member joins audibly.
export function freshMusicBox(): MusicBoxDirection {
  return {
    colour: 'yellow', part: 'verse',
    slots: { beat: 'on', bass: 'off', chords: 'off', tune: 'off', 'thing-1': 'on', 'thing-2': 'on' },
    things: { 'thing-1': null, 'thing-2': null },
    arrivals: 0,
  };
}

// A single thing is a row of one. It takes the first empty thing slot; with both full, the oldest leaves and the
// newest joins at the end.
export function bringThing(box: MusicBoxDirection, sound: ThingSound): MusicBoxDirection {
  const [first, second] = THING_SLOTS;
  const target = box.things[first] === null ? first : second;
  const things = box.things[first] !== null && box.things[second] !== null
    ? { [first]: box.things[second], [second]: [sound] } as Record<ThingSlot, ThingStep[] | null>
    : { ...box.things, [target]: [sound] };
  return { ...box, things, slots: { ...box.slots, [target]: 'on' }, arrivals: box.arrivals + 1 };
}

// A row replaces what its slot held. The same row again changes nothing, so a phone may keep sending what it sees.
export function setRow(box: MusicBoxDirection, slot: ThingSlot, steps: ThingStep[]): MusicBoxDirection {
  if (sameRow(box.things[slot], steps)) return box;
  return { ...box, things: { ...box.things, [slot]: steps }, slots: { ...box.slots, [slot]: 'on' }, arrivals: box.arrivals + 1 };
}

export const sameRow = (a: ThingStep[] | null, b: ThingStep[] | null) =>
  a === b || (a !== null && b !== null && a.length === b.length && a.every((step, i) => step === b[i]));

export function clearThing(box: MusicBoxDirection, slot: ThingSlot): MusicBoxDirection {
  return box.things[slot] === null ? box : { ...box, things: { ...box.things, [slot]: null } };
}

export function setSlot(box: MusicBoxDirection, slot: BandSlot, state: 'on' | 'off'): MusicBoxDirection {
  return box.slots[slot] === state ? box : { ...box, slots: { ...box.slots, [slot]: state } };
}

// A row from a device: one to eight known steps with at least one thing in it.
export function thingRow(value: unknown): ThingStep[] | undefined {
  if (!Array.isArray(value) || value.length < 1 || value.length > MAX_ROW) return undefined;
  const steps = value.map(step => (step === 'rest' ? 'rest' : thingSound(step)));
  if (steps.some(step => step === undefined) || steps.every(step => step === 'rest')) return undefined;
  return steps as ThingStep[];
}

// The step a row plays at a moment in the song: rows count eighth notes from the first bar and loop, so a row
// of three slides across the bar lines and comes round again every three bars.
export const rowIndex = (row: ThingStep[], bar: number, eighth: number) => (bar * 8 + eighth) % row.length;

export const songColour = (value: unknown): SongColour | undefined => SONG_COLOURS.find(item => item === value);
export const songPart = (value: unknown) => SONG_PARTS.find(item => item === value);
export const bandSlot = (value: unknown) => BAND_SLOTS.find(item => item === value);
export const thingSlot = (value: unknown) => THING_SLOTS.find(item => item === value);
export const thingSound = (value: unknown) => THING_SOUNDS.find(item => item === value);
