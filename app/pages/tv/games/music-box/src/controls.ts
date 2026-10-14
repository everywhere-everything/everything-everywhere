// The TV's keyboard as a stand-in for every device: 1 to 4 pick the colour, Q to Y switch the band on and off,
// A to G bring in a thing, Z X C choose the part.
import { BAND_SLOTS, SONG_COLOURS, SONG_PARTS, THING_SOUNDS } from '#shared/protocol.ts';
import type { Command, MusicBoxDirection } from '#shared/protocol.ts';

const COLOUR_KEYS = ['Digit1', 'Digit2', 'Digit3', 'Digit4'];
const SLOT_KEYS = ['KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyT', 'KeyY'];
const THING_KEYS = ['KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG'];
const PART_KEYS = ['KeyZ', 'KeyX', 'KeyC'];

export function keyCommand(code: string, box: MusicBoxDirection): Command | undefined {
  const colour = SONG_COLOURS[COLOUR_KEYS.indexOf(code)];
  if (colour) return { type: 'music-box-colour', colour };
  const slot = BAND_SLOTS[SLOT_KEYS.indexOf(code)];
  if (slot) return { type: 'music-box-slot', slot, state: box.slots[slot] === 'on' ? 'off' : 'on' };
  const sound = THING_SOUNDS[THING_KEYS.indexOf(code)];
  if (sound) return { type: 'music-box-thing', sound };
  const part = SONG_PARTS[PART_KEYS.indexOf(code)];
  if (part) return { type: 'music-box-part', part };
  return undefined;
}
