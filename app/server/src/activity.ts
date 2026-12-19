// What goes into the activity log, in plain words. Entries never hold keys, player names or anything a
// child said: a rename says which player, not the new name.
import { GAME_TITLES } from '#shared/protocol.ts';
import { cockpitLevel } from '#shared/levels.ts';
import { PLATFORMER_LEVELS } from '#shared/platformer-levels.ts';
import { LANGUAGE_NAMES } from '#shared/i18n.ts';
import { EXPERIMENT_TITLES, type LabEvent } from '#shared/lab.ts';
import { noteName } from '#shared/midi-profile.ts';
import type { ActivityKind, Command, EngineState, Game, Session } from '#shared/protocol.ts';

export type Note = { kind: ActivityKind; message: string };

const ENGINE_WORDS: Record<EngineState, string> = { ready: 'ready', missing: 'not installed', 'not-set-up': 'not set up', failing: 'failing' };

export function describeCommand(command: Command, before: Session, after: Session): Note | undefined {
  switch (command.type) {
    case 'platformer-level': return after.platformerLevel !== before.platformerLevel ? { kind: 'game', message: `Platformer level ${after.platformerLevel}: ${PLATFORMER_LEVELS[after.platformerLevel - 1].name}` } : undefined;
    case 'cockpit-level': return after.cockpitLevel !== before.cockpitLevel ? { kind: 'game', message: `Cockpit level ${after.cockpitLevel}: ${cockpitLevel(after.cockpitLevel).name.en}` } : undefined;
    case 'select-game': return after.game !== before.game ? { kind: 'game', message: `Game chosen: ${GAME_TITLES[after.game]}` } : undefined;
    case 'start':
    case 'preflight-done': return after.phase === 'playing' ? { kind: 'game', message: `Round ${after.round} started: ${GAME_TITLES[after.game]}` } : undefined;
    case 'lab-open': return after !== before ? { kind: 'system', message: `Lab: ${EXPERIMENT_TITLES[command.experiment]}` } : undefined;
    case 'lab-close': return after !== before ? { kind: 'system', message: 'Lab closed: the TV shows the games' } : undefined;
    case 'stop': return before.phase !== 'waiting' ? { kind: 'game', message: `Round ${before.round} stopped` } : undefined;
    case 'rename': return after !== before ? { kind: 'game', message: `Player ${command.slot + 1} renamed` } : undefined;
    case 'people-set': return after !== before ? { kind: 'setup', message: `People who may play: ${command.people.length}` } : undefined;
    case 'voice-narrator': return after !== before ? { kind: 'voice', message: `Narrator ${command.narrator}` } : undefined;
    case 'voice-engine': return after !== before ? { kind: 'voice', message: `Narrator voice: ${command.engine === 'piper' ? 'Piper' : 'ElevenLabs'}` } : undefined;
    case 'welcome': return after !== before ? { kind: 'setup', message: command.welcome === 'done' ? 'Getting started done: the TV shows the games' : 'The TV shows the welcome screen' } : undefined;
    case 'set-language': return after !== before ? { kind: 'setup', message: `Language: ${LANGUAGE_NAMES[command.language]}` } : undefined;
    case 'music-auto': return after !== before ? { kind: 'music', message: `Music with each round: ${command.auto}` } : undefined;
    case 'music-keep': return { kind: 'music', message: `Song kept for this world: ${command.song.title}` };
    case 'setup-elevenlabs': return { kind: 'setup', message: command.apiKey ? `ElevenLabs key saved (…${command.apiKey.slice(-4)}), voice ${command.voiceId}` : `ElevenLabs voice set to ${command.voiceId}` };
    case 'setup-elevenlabs-forget': return { kind: 'setup', message: 'ElevenLabs key forgotten' };
    case 'setup-spotify': return { kind: 'setup', message: `Spotify app saved (client ID …${command.clientId.slice(-4)}), speaker "${command.deviceName}"` };
    case 'setup-spotify-forget': return { kind: 'setup', message: 'Spotify unlinked' };
    case 'setup-anthropic': return { kind: 'setup', message: `Claude API key saved (…${command.apiKey.slice(-4)})` };
    case 'setup-anthropic-forget': return { kind: 'setup', message: 'Claude API key forgotten' };
    case 'setup-openai': return { kind: 'setup', message: `OpenAI API key saved (…${command.apiKey.slice(-4)})` };
    case 'setup-openai-forget': return { kind: 'setup', message: 'OpenAI API key forgotten' };
    case 'setup-gamekeeper': return { kind: 'setup', message: `AI: ${command.provider === 'claude' ? 'Claude' : 'OpenAI'} first, daily cap €${command.dailyCapEur.toFixed(2)}` };
    case 'gamekeeper-clear': return { kind: 'gamekeeper', message: 'Gamekeeper chat cleared' };
    case 'art-look': {
      const { timeOfDay, weather, light, title } = command.look;
      return after !== before ? { kind: 'gamekeeper', message: `Look: ${timeOfDay}, ${weather}, ${light}${title ? `, title "${title}"` : ''}` } : undefined;
    }
    case 'art-reset': return after !== before ? { kind: 'gamekeeper', message: 'Look back to usual' } : undefined;
    case 'plan-set': return command.plan ? { kind: 'game', message: `Plan: ${command.plan.title}` } : undefined;
    case 'plan-save': return { kind: 'setup', message: `Plan saved: ${command.plan.title}` };
    case 'plan-delete': return { kind: 'setup', message: `Plan deleted: ${command.id}` };
    case 'world-set': return { kind: 'game', message: `World: ${command.world.name}` };
    case 'world-save': return { kind: 'setup', message: `World saved: ${command.world.name}` };
    case 'world-delete': return { kind: 'setup', message: `World deleted: ${command.id}` };
    case 'inventory-set': return { kind: 'setup', message: `Inventory: ${command.inventory.items.length} devices listed, ${command.inventory.places.length} places` };
    case 'story-setup': return { kind: 'setup', message: `Storyteller: ${command.character}, for ${command.ages}` };
    case 'madscan-place': return after !== before ? { kind: 'game', message: command.egg ? `Madscan: an egg on card ${command.card}` : `Madscan: no egg on card ${command.card}` } : undefined;
    case 'madscan-found': return after !== before ? { kind: 'game', message: `Madscan: the egg on card ${command.card} found on trust` } : undefined;
    case 'madscan-grabbed': return after !== before ? { kind: 'game', message: command.card ? `Madscan: grabbed the egg on card ${command.card}` : 'Madscan: a grab caught nothing' } : undefined;
    default: return undefined;
  }
}

// What the server can see of the hardware and services, compared every few seconds.
export type Snapshot = {
  tv: Game | null; deck: string | null; midi: string | null;
  piper: EngineState; elevenlabs: EngineState; whisper: EngineState;
  spotify: EngineState; spotifyError: string | null;
  // The printer's and scanner's state with what needs attention, such as "needs-attention: out of paper".
  printer: string | null; scanner: string | null;
};

export function describeChanges(before: Snapshot, after: Snapshot): Note[] {
  const notes: Note[] = [];
  if (before.tv !== after.tv) {
    notes.push({ kind: 'device', message: after.tv ? `TV showing ${GAME_TITLES[after.tv]}` : 'TV stopped responding' });
  }
  if (before.deck !== after.deck) notes.push({ kind: 'device', message: after.deck ? `${after.deck} connected` : `${before.deck} disconnected` });
  if (before.midi !== after.midi) notes.push({ kind: 'device', message: after.midi ? `Music keyboard ${after.midi} connected` : `Music keyboard ${before.midi} disconnected` });
  for (const engine of ['piper', 'elevenlabs', 'whisper'] as const) {
    if (before[engine] !== after[engine]) {
      const name = { piper: 'Piper', elevenlabs: 'ElevenLabs', whisper: 'Speech recognition' }[engine];
      notes.push({ kind: 'voice', message: `${name}: ${ENGINE_WORDS[after[engine]]}` });
    }
  }
  for (const kind of ['printer', 'scanner'] as const) {
    if (before[kind] !== after[kind] && after[kind] !== null) notes.push({ kind: 'device', message: `${kind === 'printer' ? 'Printer' : 'Scanner'}: ${after[kind]}` });
  }
  if (before.spotify !== after.spotify || (after.spotifyError && before.spotifyError !== after.spotifyError)) {
    notes.push({ kind: 'music', message: after.spotifyError ? `Spotify: ${after.spotifyError}` : `Spotify: ${ENGINE_WORDS[after.spotify]}` });
  }
  return notes;
}

// What a device, the Pi or the TV did in the lab. Movements, touches and the live picture's connection details are left out.
export function describeLabEvent(event: LabEvent): Note | undefined {
  const lab = (message: string): Note => ({ kind: 'lab', message });
  switch (event.source) {
    case 'pico-panel': return lab(`Pico panel: ${event.colour} pressed`);
    case 'stream-deck': return lab(`Stream Deck: key ${event.key + 1} pressed`);
    case 'music-keyboard': {
      const [status = 0, first = 0, second = 0] = event.bytes;
      const type = status & 0xf0;
      if (type === 0x90 && second > 0) return lab(`Music keyboard: ${noteName(first)} at velocity ${second}`);
      return type === 0xb0 ? lab(`Music keyboard: control ${first} at ${second}`) : undefined;
    }
    case 'phone': {
      const seat = event.seat ? `${event.seat} phone` : 'Phone';
      const report = event.report;
      if (report.kind === 'delay') return lab(`${seat}: ${report.ms} ms to the Pi and back`);
      if (report.kind === 'colour' && report.colour) return lab(`${seat}: camera sees ${report.colour}`);
      if (report.kind === 'object' && report.label) return lab(`${seat}: camera sees ${report.label}`);
      return undefined;
    }
    case 'speaker': return lab(`Speaker: ${event.step} after ${(event.ms / 1000).toFixed(1)} s`);
    case 'parent': return lab(`Parent: ${event.ask.answer} after ${(event.ms / 1000).toFixed(1)} s`);
    case 'dev-lab': return lab(`Pi: ${event.text}`);
    case 'tv': return lab(`TV: ${event.text}`);
    case 'live-picture': return undefined;
  }
}
