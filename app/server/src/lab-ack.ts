// The Pi's answer to each button on the Dev lab page: what it did, or why nothing could happen, so a press never
// passes in silence.
import type { Command, DeckStatus, EngineState, MidiStatus } from '#shared/protocol.ts';
import type { LabOutcome } from '#shared/lab.ts';
import { EXPERIMENT_TITLES } from '#shared/lab.ts';
import type { PaperStatus } from '#devices/paper/paper.ts';

// What the Pi knows about the room when a button is pressed.
export type Room = {
  lab: 'open' | 'closed'; tv: 'seen' | 'not-seen'; phones: number; panels: number;
  deck: DeckStatus; midi: MidiStatus; spotify: EngineState; paper: PaperStatus;
};
export type Ack = { outcome: LabOutcome; text: string };

const done = (text: string): Ack => ({ outcome: 'done', text });
const notPossible = (text: string): Ack => ({ outcome: 'not-possible', text });

// Undefined for commands that are not Dev lab buttons, or that answer in their own way (phone reports, TV notes,
// the speaker's timing and the parent's answer arrive as their own events).
export function labAck(command: Command, room: Room): Ack | undefined {
  if (command.type === 'lab-close') return done('The lab is closed: the TV goes back to the games.');
  if (!command.type.startsWith('lab-') || command.type === 'lab-phone-report' || command.type === 'lab-tv-note' || command.type === 'lab-picture-signal') return undefined;
  if (room.lab === 'closed' && command.type !== 'lab-open') return notPossible('The lab is not open.');
  const onTv = (what: string) => (room.tv === 'seen' ? done(`${what} on the TV.`) : notPossible(`${what}, but no TV has reported to the Pi lately: is the TV on?`));
  switch (command.type) {
    case 'lab-open': return onTv(`${EXPERIMENT_TITLES[command.experiment]} is open`);
    case 'lab-pad': return onTv('The controllers are set');
    case 'lab-sound': return onTv(command.sound.kind === 'phrase' ? 'Asked for the sentence' : `Asked for the ${command.sound.kind === 'tune' ? 'wake-up tune' : 'finale'}`);
    case 'lab-screen': return onTv('The screen test changed');
    case 'lab-visual': return onTv('The scene changed');
    case 'lab-listen': return onTv('Listening for five seconds');
    case 'lab-picture-delay': return onTv('Timing the live picture');
    case 'lab-webcam': return onTv(`The webcam is turning ${command.state}`);
    case 'lab-page': return onTv('The page changed');
    case 'lab-parent-ask': return onTv('The room is asked');
    case 'lab-parent-answer': return done(`You said ${command.answer}.`);
    case 'lab-preflight': return done('The preflight runs; the lab comes back after it.');
    case 'lab-deck-key':
    case 'lab-deck-brightness':
      return room.deck ? done(`The ${room.deck.model} shows it.`) : notPossible('No Stream Deck is plugged into the Pi.');
    case 'lab-pico':
    case 'lab-pico-buzz':
      return room.panels ? done(command.type === 'lab-pico' ? 'The panel\'s lights are set.' : 'The panel buzzes, if it has a motor.') : notPossible('No Pico panel is connected.');
    case 'lab-phone-buzz':
      return room.phones ? done(`${room.phones === 1 ? 'The phone vibrates' : `${room.phones} phones vibrate`}, except iPhones.`) : notPossible('No phone is connected.');
    case 'lab-midi-note':
    case 'lab-midi-chime':
      if (!room.midi) return notPossible('No music keyboard is plugged into the Pi.');
      return room.midi.output === 'present' ? done(`Sent to ${room.midi.name}; it sounds if it has its own sound.`) : notPossible(`${room.midi.name} takes no notes back.`);
    case 'lab-speaker-time':
      return room.spotify === 'not-set-up' ? notPossible('Spotify is not set up.') : done('Timing the speaker: the result follows.');
    default: return undefined;
  }
}

// Paper and music buttons on the Dev lab page are the setup page's own commands; they get an answer in the lab too.
export function roomAck(command: Command, room: Room): Ack | undefined {
  if (room.lab === 'closed') return undefined;
  switch (command.type) {
    case 'paper-scan': return room.paper.scanner ? done(`Scanning on ${room.paper.scanner.name}…`) : notPossible('No scanner is chosen on the setup page.');
    case 'paper-scan-keep': return done('The scan is kept with the family\'s art.');
    case 'paper-scan-discard': return done('The scan is thrown away.');
    case 'music-resume':
    case 'music-pause':
    case 'music-volume':
      return room.spotify === 'not-set-up' ? notPossible('Spotify is not set up.') : done(`Asked Spotify to ${command.type === 'music-resume' ? 'play' : command.type === 'music-pause' ? 'pause' : `set the volume to ${command.percent}%`}.`);
    case 'start': return room.lab === 'open' ? done('A round starts, so the lab closes.') : undefined;
    default: return undefined;
  }
}
