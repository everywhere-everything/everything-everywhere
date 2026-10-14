import type { Command, MidiStatus, Session } from '../../shared/protocol.ts';

// The parts of a MIDI library the server uses, so tests can stand in a fake keyboard.
export type MidiLibrary = {
  inputs: () => string[];
  outputs: () => string[];
  openInput: (name: string, onMessage: (bytes: number[]) => void) => { close: () => void };
  openOutput: (name: string) => { send: (bytes: number[]) => void; close: () => void };
};
export type Midi = { status: () => MidiStatus; chime: () => void; close: () => void };
type Options = { session: () => Session; apply: (command: Command) => void; onChange: () => void; library?: MidiLibrary; scanMs?: number };

const SCAN_MS = 3000;
// The dial follows a turning knob at most this often, so a stream of control changes does not flood the TV.
const DIAL_MS = 50;
// Keys from C2 to C7, the range of a 61-key keyboard, spread the dial from empty to full.
const LOW_KEY = 36;
const HIGH_KEY = 96;
// Rising C major, then all notes off: the keyboard's part in the preflight, if it can make sound.
const CHIME = [60, 64, 67, 72];
const CHIME_STEP_MS = 160;
const CHIME_VELOCITY = 64;

export type MidiEvent = { kind: 'key'; note: number; velocity: number } | { kind: 'control'; number: number; value: number };

// A pressed key or a moved control on any channel. Releases, pitch bend (which springs back) and the rest are ignored.
export function readMessage(bytes: number[]): MidiEvent | undefined {
  const [status = 0, first = 0, second = 0] = bytes;
  const type = status & 0xf0;
  if (type === 0x90 && second > 0) return { kind: 'key', note: first, velocity: second };
  if (type === 0xb0) return { kind: 'control', number: first, value: second };
  return undefined;
}

// Knobs, faders and the mod wheel; not pedals, bank select, data entry or channel mode messages.
const continuous = (number: number) => (number >= 1 && number <= 31 && number !== 6) || (number >= 70 && number <= 95) || (number >= 102 && number <= 119);

// Where the cockpit's pressure dial goes (0..1): a knob's position, or a key's place from low to high.
export function dialLevel(event: MidiEvent): number | undefined {
  if (event.kind === 'control') return continuous(event.number) ? event.value / 127 : undefined;
  return Math.max(0, Math.min(1, (event.note - LOW_KEY) / (HIGH_KEY - LOW_KEY)));
}

// ALSA lists its own loopback port, which is not a keyboard.
const isKeyboard = (name: string) => !/^midi through/i.test(name);
// An output on the same device: the same name, or failing that the same client name before the colon.
function matchingOutput(input: string, outputs: string[]): string | undefined {
  return outputs.find(name => name === input) ?? outputs.find(name => name.split(':')[0] === input.split(':')[0]);
}

// Loads @julusian/midi lazily, so the server still runs where its native addon is unavailable.
async function loadLibrary(): Promise<MidiLibrary | undefined> {
  try {
    const { Input, Output } = await import('@julusian/midi');
    return {
      inputs: () => Input.getPortNames(),
      outputs: () => Output.getPortNames(),
      openInput: (name, onMessage) => {
        const input = new Input();
        input.on('message', (_delta, message) => onMessage(message));
        input.openPortByName(name);
        return { close: () => input.destroy() };
      },
      openOutput: name => {
        const output = new Output();
        output.openPortByName(name);
        return { send: bytes => output.sendMessage(bytes), close: () => output.destroy() };
      },
    };
  } catch {
    return undefined;
  }
}

// Finds a music keyboard or other MIDI controller, lets it set the cockpit's pressure dial and plays its preflight part.
export async function startMidi({ session, apply, onChange, library: given, scanMs = SCAN_MS }: Options): Promise<Midi> {
  const library = given ?? await loadLibrary();
  if (!library) return { status: () => null, chime: () => {}, close: () => {} };
  let open: { name: string; input: { close: () => void }; output?: { send: (bytes: number[]) => void; close: () => void } } | undefined;
  let pending: number | undefined;
  let dialTimer: ReturnType<typeof setTimeout> | undefined;
  const chimeTimers = new Set<ReturnType<typeof setTimeout>>();

  function sendDial() {
    dialTimer = undefined;
    if (pending === undefined) return;
    apply({ type: 'cockpit-repair', action: { kind: 'dial', level: pending } });
    pending = undefined;
    dialTimer = setTimeout(sendDial, DIAL_MS);
  }

  function heard(bytes: number[]) {
    const event = readMessage(bytes);
    const level = event && dialLevel(event);
    if (level === undefined || session().game !== 'cockpit') return;
    pending = level;
    if (!dialTimer) sendDial();
  }

  function lose() {
    if (!open) return;
    const old = open;
    open = undefined;
    try { old.input.close(); old.output?.close(); } catch { /* already gone */ }
    onChange();
  }

  function scan() {
    try {
      const inputs = library!.inputs().filter(isKeyboard);
      if (open && !inputs.includes(open.name)) lose();
      if (open || !inputs[0]) return;
      const name = inputs[0];
      const input = library!.openInput(name, heard);
      const outputName = matchingOutput(name, library!.outputs().filter(isKeyboard));
      let output: ReturnType<MidiLibrary['openOutput']> | undefined;
      try { output = outputName ? library!.openOutput(outputName) : undefined; } catch { output = undefined; }
      open = { name, input, output };
      onChange();
    } catch {
      lose();
    }
  }

  function chime() {
    const output = open?.output;
    if (!output) return;
    const later = (ms: number, bytes: number[]) => {
      const timer = setTimeout(() => { chimeTimers.delete(timer); try { output.send(bytes); } catch { /* unplugged */ } }, ms);
      chimeTimers.add(timer);
    };
    CHIME.forEach((note, i) => later(i * CHIME_STEP_MS, [0x90, note, CHIME_VELOCITY]));
    CHIME.forEach(note => later(CHIME.length * CHIME_STEP_MS * 2, [0x80, note, 0]));
  }

  const timer = setInterval(scan, scanMs);
  scan();
  return {
    status: () => (open ? { name: open.name.split(':')[0], output: open.output ? 'present' : 'absent' } : null),
    chime,
    close: () => {
      clearInterval(timer); clearTimeout(dialTimer);
      for (const item of chimeTimers) clearTimeout(item);
      lose();
    },
  };
}
