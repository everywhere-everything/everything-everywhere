// What a music keyboard is doing right now, from its raw MIDI messages: the keys held and how hard, each control's
// position, the bend wheel. Releases count here, unlike when the Pi learns what a keyboard has.
export type Played = {
  held: Map<number, number>;
  controls: Map<number, number>;
  // -1..1 from the bend wheel's middle.
  bend: number;
  last: string;
};

export const emptyPlayed = (): Played => ({ held: new Map(), controls: new Map(), bend: 0, last: '' });

export function play(state: Played, bytes: number[]): Played {
  const [status = 0, first = 0, second = 0] = bytes;
  const type = status & 0xf0;
  const channel = (status & 0x0f) + 1;
  if (type === 0x90 && second > 0) {
    const held = new Map(state.held).set(first, second);
    return { ...state, held, last: `Note ${first} on, velocity ${second}, channel ${channel}` };
  }
  if (type === 0x80 || type === 0x90) {
    const held = new Map(state.held);
    held.delete(first);
    return { ...state, held, last: `Note ${first} off, channel ${channel}` };
  }
  if (type === 0xb0) return { ...state, controls: new Map(state.controls).set(first, second), last: `Control ${first} at ${second}, channel ${channel}` };
  if (type === 0xe0) {
    const value = (second << 7) | first;
    return { ...state, bend: (value - 8192) / 8192, last: `Bend ${value}` };
  }
  if (type === 0xa0 || type === 0xd0) return { ...state, last: `Aftertouch ${type === 0xa0 ? `on note ${first}, ` : ''}pressure ${type === 0xa0 ? second : first}` };
  if (type === 0xc0) return { ...state, last: `Program ${first + 1}` };
  if (status === 0xf0) return { ...state, last: `System message (${bytes.length} bytes)` };
  return state;
}
