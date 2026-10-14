import type { Command, MidiStatus, Session } from '#shared/protocol.ts';
import { IDENTITY_REQUEST, controlKind, emptyProfile, keyRange, learn, readMessage, type MidiEvent, type MidiProfile } from '#shared/midi-profile.ts';

// The parts of a MIDI library the server uses, so tests can stand in a fake keyboard.
export type MidiLibrary = {
  inputs: () => string[];
  outputs: () => string[];
  openInput: (name: string, onMessage: (bytes: number[]) => void) => { close: () => void };
  openOutput: (name: string) => { send: (bytes: number[]) => void; close: () => void };
};
// Where learnt profiles are kept between runs, by the keyboard's name.
export type Profiles = { get: (name: string) => MidiProfile | undefined; set: (name: string, profile: MidiProfile) => void };
export type Midi = {
  status: () => MidiStatus; chime: () => void; setSound: (sound: MidiProfile['sound']) => void; forget: () => void; close: () => void;
  // Plays one note back to a keyboard with its own sound, as the lab asks.
  play: (note: number) => void;
};
// `onLab` hears every message, releases too, while the lab tries the keyboard.
type Options = {
  session: () => Session; apply: (command: Command) => void; onChange: () => void;
  library?: MidiLibrary; profiles?: Profiles; scanMs?: number; onLab?: (bytes: number[]) => void;
};
// A note the lab plays lasts this long.
const LAB_NOTE_MS = 400;
// Long system messages are cut short for the lab; only their start says what they are.
const LAB_BYTES = 16;

const SCAN_MS = 3000;
// The dial follows a turning knob at most this often, so a stream of control changes does not flood the TV.
const DIAL_MS = 50;
// What is learnt shows on the director this soon, and is written to the database this often at most.
const SHOW_MS = 300;
const SAVE_MS = 2000;
// Before the keys are known, C2 to C7 (a 61-key keyboard) spread the dial from empty to full.
const LOW_KEY = 36;
const HIGH_KEY = 96;
// Fewer keys than an octave seen so far say little about the keyboard's size.
const LEARNT_SPAN = 12;
// Rising C major, then all notes off: the keyboard's part in the preflight, if it can make sound.
const CHIME = [60, 64, 67, 72];
const CHIME_STEP_MS = 160;
const CHIME_VELOCITY = 64;

// Where the cockpit's pressure dial goes (0..1): a knob's position, or a key's place across the keys seen so far.
export function dialLevel(event: MidiEvent, profile: MidiProfile): number | undefined {
  if (event.kind === 'control') {
    const control = profile.controls.find(item => item.number === event.number);
    return control && controlKind(control) === 'knob' ? event.value / 127 : undefined;
  }
  if (event.kind !== 'key' || (profile.pads.includes(event.note) && !profile.notes.includes(event.note))) return undefined;
  const range = keyRange(profile);
  const [low, high] = range && range.span >= LEARNT_SPAN ? [range.lowest, range.highest] : [LOW_KEY, HIGH_KEY];
  return Math.max(0, Math.min(1, (event.note - low) / (high - low)));
}

// ALSA lists its own loopback port, which is not a keyboard.
const isKeyboard = (name: string) => !/^midi through/i.test(name);
// ALSA adds the client and port numbers ("Keystation 49 MK3:Keystation 49 MK3 MIDI 1 20:0"); the part before
// the colon names the device and stays the same between plug-ins.
const deviceName = (port: string) => port.split(':')[0];
// An output on the same device: the same name, or failing that the same device name.
function matchingOutput(input: string, outputs: string[]): string | undefined {
  return outputs.find(name => name === input) ?? outputs.find(name => deviceName(name) === deviceName(input));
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
        // System exclusive messages carry the identity reply; clock and active sensing are noise.
        input.ignoreTypes(false, true, true);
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

// Finds a music keyboard or other MIDI controller, learns what it has, lets it set the cockpit's pressure dial
// and plays its preflight part.
export async function startMidi({ session, apply, onChange, library: given, profiles, scanMs = SCAN_MS, onLab = () => {} }: Options): Promise<Midi> {
  const library = given ?? await loadLibrary();
  if (!library) return { status: () => null, chime: () => {}, play: () => {}, setSound: () => {}, forget: () => {}, close: () => {} };
  type Open = { port: string; name: string; input: { close: () => void }; output?: { send: (bytes: number[]) => void; close: () => void }; profile: MidiProfile };
  let open: Open | undefined;
  let pending: number | undefined;
  let dialTimer: ReturnType<typeof setTimeout> | undefined;
  let showTimer: ReturnType<typeof setTimeout> | undefined;
  let saveTimer: ReturnType<typeof setTimeout> | undefined;
  const chimeTimers = new Set<ReturnType<typeof setTimeout>>();

  function sendDial() {
    dialTimer = undefined;
    if (pending === undefined) return;
    apply({ type: 'cockpit-repair', action: { kind: 'dial', level: pending } });
    pending = undefined;
    dialTimer = setTimeout(sendDial, DIAL_MS);
  }

  function save() {
    saveTimer = undefined;
    if (open) profiles?.set(open.name, open.profile);
  }

  function learnt(profile: MidiProfile) {
    if (!open || profile === open.profile) return;
    open.profile = profile;
    showTimer ??= setTimeout(() => { showTimer = undefined; onChange(); }, SHOW_MS);
    saveTimer ??= setTimeout(save, SAVE_MS);
  }

  function heard(bytes: number[]) {
    const inLab = session().lab?.experiment === 'music-keyboard';
    if (inLab && open) onLab(bytes.slice(0, LAB_BYTES));
    const event = readMessage(bytes);
    if (!event || !open) return;
    learnt(learn(open.profile, event));
    const level = dialLevel(event, open.profile);
    if (level === undefined || session().game !== 'cockpit' || session().lab) return;
    pending = level;
    if (!dialTimer) sendDial();
  }

  function lose() {
    if (!open) return;
    clearTimeout(saveTimer);
    save();
    const old = open;
    open = undefined;
    try { old.input.close(); old.output?.close(); } catch { /* already gone */ }
    onChange();
  }

  function scan() {
    try {
      const inputs = library!.inputs().filter(isKeyboard);
      if (open && !inputs.includes(open.port)) lose();
      if (open || !inputs[0]) return;
      const port = inputs[0];
      const name = deviceName(port);
      open = { port, name, input: { close: () => {} }, profile: profiles?.get(name) ?? emptyProfile() };
      open.input = library!.openInput(port, heard);
      const outputName = matchingOutput(port, library!.outputs().filter(isKeyboard));
      try { open.output = outputName ? library!.openOutput(outputName) : undefined; } catch { open.output = undefined; }
      // Many keyboards say who they are when asked; the answer arrives as a message like any other.
      try { open.output?.send(IDENTITY_REQUEST); } catch { /* it may not take system messages */ }
      onChange();
    } catch {
      lose();
    }
  }

  function later(ms: number, bytes: number[]) {
    const output = open?.output;
    if (!output) return;
    const timer = setTimeout(() => { chimeTimers.delete(timer); try { output.send(bytes); } catch { /* unplugged */ } }, ms);
    chimeTimers.add(timer);
  }

  function chime() {
    CHIME.forEach((note, i) => later(i * CHIME_STEP_MS, [0x90, note, CHIME_VELOCITY]));
    CHIME.forEach(note => later(CHIME.length * CHIME_STEP_MS * 2, [0x80, note, 0]));
  }

  const timer = setInterval(scan, scanMs);
  scan();
  return {
    status: () => (open ? { name: open.name, output: open.output ? 'present' : 'absent', profile: open.profile } : null),
    chime,
    play: note => { later(0, [0x90, note, CHIME_VELOCITY]); later(LAB_NOTE_MS, [0x80, note, 0]); },
    setSound: sound => { if (open) learnt({ ...open.profile, sound }); },
    // Starts learning again from nothing, for a keyboard that was played oddly or swapped for another of the same name.
    forget: () => {
      if (!open) return;
      learnt(emptyProfile());
      try { open.output?.send(IDENTITY_REQUEST); } catch { /* as above */ }
    },
    close: () => {
      clearInterval(timer); clearTimeout(dialTimer); clearTimeout(showTimer);
      for (const item of chimeTimers) clearTimeout(item);
      lose();
    },
  };
}
