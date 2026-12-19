import type { Connected, DeviceKind, Inventory } from './capabilities.ts';
import type { GamePlan, Parameters } from './plans.ts';
import type { World, WorldSummary } from './worlds.ts';
import type { CheckedPart, Preflight, PreflightReport } from './preflight.ts';
import type { Language } from './i18n.ts';
import type { MidiProfile, Sound } from './midi-profile.ts';
import type { FamilyArtStatus } from './family-art.ts';
import type { UsbDevice } from './usb.ts';
import type { PaperKind, PaperStatus } from './paper.ts';
import type { DeckKey, Experiment, Lab, LabEvent, LabSound, PageLayout, PhoneReport, PicoPattern, PictureSignal, ScreenTest, Visual } from './lab.ts';
import type { DualSenseOutput } from './dualsense.ts';
import type { Egg, GrabOutcome, MadscanDirection } from './madscan.ts';

// Messages between the Pi's session server, the TV, the director, the phones and the Pico panel.
export const MAX_PLAYERS = 4;
export const MAX_NAME_LENGTH = 16;
// Everyone who may play, set on the setup page; each round some of them take the player slots.
export const MAX_PEOPLE = 12;
// `title` says whether the room is named after this person on the title screens ("Max & Finn's Machine Room").
export type PersonTitle = 'in-title' | 'not-in-title';
export type Person = { name: string; title: PersonTitle };

export const GAMES = ['platformer', 'firefly', 'cockpit', 'jamback', 'madscan'] as const;
export type Game = typeof GAMES[number];
// Where the TV opens each game.
export const TV_PATH = '/tv';
export const GAME_PATHS: Record<Game, string> = { platformer: '/tv/games/platformer/', firefly: '/tv/games/firefly/', cockpit: '/tv/games/cockpit/', 'jamback': '/tv/games/jamback/', madscan: '/tv/games/madscan/' };
export const GAME_TITLES: Record<Game, string> = { platformer: 'Platformer', firefly: 'Firefly Jar', cockpit: 'Cockpit', 'jamback': 'Jamback', madscan: 'Madscan' };

export const FIREFLY_COLOURS = ['gold', 'blue', 'pink', 'green'] as const;
export type FireflyColour = typeof FIREFLY_COLOURS[number];
// The director's levers in Firefly Jar. `releases` grows each time the director lets more fireflies out.
export type FireflyDirection = { rain: boolean; owl: boolean; only: FireflyColour | null; releases: number };

// Cockpit: two seats up front, each with a phone. One seat flies; the other player goes to the back to repair.
export const SEATS = ['left', 'right'] as const;
export type Seat = typeof SEATS[number];
export const PART_COLOURS = ['red', 'yellow', 'green', 'blue'] as const;
export type PartColour = typeof PART_COLOURS[number];
// The colours a worn part may need to be replaced with: something of that colour found in the house and shown to
// the camera. The four part colours come first.
export const HUNT_COLOURS = ['red', 'yellow', 'green', 'blue', 'orange', 'purple', 'pink', 'brown', 'white', 'black'] as const;
export type HuntColour = typeof HUNT_COLOURS[number];
// Everyday things a repairer can be sent to find and show the phone's camera, named as the phone's
// object detector (the COCO labels) names them, with the space as a hyphen.
export const FETCH_OBJECTS = ['cup', 'bottle', 'book', 'teddy-bear', 'banana', 'apple', 'spoon', 'bowl', 'backpack', 'clock'] as const;
export type FetchObject = typeof FETCH_OBJECTS[number];
// `breaks` and `fixes` grow each time the director breaks something or fixes everything.
// `swaps` counts the director's asks for the players to swap seats: nothing changes on the devices, the TV only asks.
// `breakKind` is the kind of breakdown the director asked for with the latest break, or null for any.
export type CockpitDirection = { pilot: Seat; breaks: number; fixes: number; swaps: number; breakKind?: FaultKind | null };
// What the repairer did: a press of a coloured button (the Pico panel or the phone), a new part
// shown to the phone's camera, an object found and shown to it, or the phone's pressure dial (0..1).
export type RepairAction =
  | { kind: 'tighten'; colour: PartColour }
  | { kind: 'part'; colour: HuntColour }
  | { kind: 'object'; object: FetchObject }
  | { kind: 'dial'; level: number };
// The one device the repairer uses for each kind of repair, as cast by app/shared/binding.ts; null when nothing can.
export type CockpitKit = Record<RepairAction['kind'], DeviceKind | null>;
export type Feeling = 'better' | 'worse';
// Inputs the server passes on from phones and the panel to the TV, and from the pilot to the repairer.
export type CockpitInput =
  | { kind: 'repair'; action: RepairAction }
  // A phone held as a yoke: -1..1 each way.
  | { kind: 'steer'; x: number; y: number }
  | { kind: 'feedback'; feeling: Feeling }
  | { kind: 'horn' };
export type FaultKind = 'loose' | 'worn' | 'pressure' | 'fetch';
// What the TV tells the phones and the panel about the engine. The pressure target is not shared:
// the pilot reads it off the gauge and talks the repairer to it.
// What came of the latest repair attempt, for the repairer's phone: `n` counts attempts so the same outcome twice
// in a row still shows. Nothing is ever lost by a wrong attempt; a wrong digit only starts the reset code again.
export type RepairOutcome = 'fixed' | 'progress' | 'nothing' | 'wrong';
export type CockpitView = {
  state: 'waiting' | 'flying' | 'landed' | 'crashed';
  // `object` is set for a fetch fault and `code` for a loose part: the pilot's phone says them; the repairer's never shows them.
  // `entered` is how many digits of the code are in, which the repairer may see.
  // `hunt` is the colour to find for a worn part, which the repairer's phone never shows either.
  fault: { kind: FaultKind; colour: PartColour; object?: FetchObject; code?: number[]; entered?: number; hunt?: HuntColour } | null;
  // Seconds until the open fault blows up the engine.
  fuse: number | null;
  // What ended a crashed flight.
  wreck: 'asteroid' | 'engine' | null;
  // How close the dial is to the target, 0..1, while a pressure fault is open.
  closeness: number | null;
  malfunction: number;
  // Where the pressure dial sits (0..1), so a phone's dial can follow it between flights and seats.
  dial: number;
  repair: { n: number; outcome: RepairOutcome } | null;
  rings: number;
  // Seconds of the flight left, and the best number of rings in any flight so far on this TV.
  secondsLeft: number; best: number;
};
export const MAX_MALFUNCTION = 3;

// Jamback: a looping song the room plays together. The colour sets the song's mood, the part where it is in the
// song, and each slot is one member of the band. A thing from the room plays in one of the two thing slots, sounding
// as its kind of thing does. Every change is heard from the next bar.
export const SONG_COLOURS = ['red', 'yellow', 'green', 'blue'] as const;
export type SongColour = typeof SONG_COLOURS[number];
export const SONG_PARTS = ['verse', 'chorus', 'break'] as const;
export type SongPart = typeof SONG_PARTS[number];
export const BAND_SLOTS = ['beat', 'bass', 'chords', 'tune', 'thing-1', 'thing-2'] as const;
export type BandSlot = typeof BAND_SLOTS[number];
export const THING_SLOTS = ['thing-1', 'thing-2'] as const;
export type ThingSlot = typeof THING_SLOTS[number];
export const THING_SOUNDS = ['ring', 'thump', 'snap', 'bounce', 'mystery'] as const;
export type ThingSound = typeof THING_SOUNDS[number];
export type SlotState = 'on' | 'off';
// A thing slot holds a row: things lined up in front of the camera play left to right, one per eighth note, and loop.
// One thing shown close up is a row of one. A gap in the line is a rest.
export type ThingStep = ThingSound | 'rest';
export const MAX_ROW = 8;
// `arrivals` grows each time a thing or row joins, so the TV can play it straight away even when it is the same as before.
export type JambackDirection = {
  colour: SongColour; part: SongPart; slots: Record<BandSlot, SlotState>; things: Record<ThingSlot, ThingStep[] | null>; arrivals: number;
};

// The TV narrator speaks the family's language. ElevenLabs only ever receives the fixed sentences in app/shared/phrases.ts.
export type VoiceEngine = 'elevenlabs' | 'piper';
export type VoiceSetting = { narrator: 'on' | 'off'; engine: VoiceEngine };
// Whether the gamekeeper starts music when a round starts and stops it when the round stops.
export type MusicSetting = { auto: 'on' | 'off' };

// The game plan in play (app/shared/plans.ts): the TV reads its parameters, the storyteller its levers.
export type ActivePlan = { id: string; title: string; game: Game; parameters: Parameters; levers: string[]; checklist: string[] };

// The art director's look: drawn over each game's own picture-book scene, never replacing it.
// `usual` / `clear` / `neutral` with no title is the game as it always looks.
export const TIMES_OF_DAY = ['usual', 'day', 'dusk', 'night', 'dawn'] as const;
export const WEATHERS = ['clear', 'mist', 'snow', 'stars', 'drizzle'] as const;
export const LIGHTS = ['neutral', 'warm', 'cool'] as const;
export type Look = {
  timeOfDay: typeof TIMES_OF_DAY[number]; weather: typeof WEATHERS[number]; light: typeof LIGHTS[number];
  // A chapter title card shown when the next round starts.
  title: string | null;
};
export const USUAL_LOOK: Look = { timeOfDay: 'usual', weather: 'clear', light: 'neutral', title: null };
// Firefly Jar's rain is a game lever, so its look never adds drizzle.
export const LOOK_WEATHERS: Record<Game, readonly Look['weather'][]> = {
  platformer: WEATHERS, firefly: ['clear', 'mist', 'snow', 'stars'], cockpit: WEATHERS, 'jamback': WEATHERS, madscan: WEATHERS,
};

// `preflight` is the show that runs through every device before each round (app/shared/preflight.ts).
export type Phase = 'waiting' | 'preflight' | 'playing';
// `round` grows on every start, so the TV can tell a fresh start from a repeated state message.
// `platformerLevel` is the level the platformer starts a round on, from 1 (app/shared/platformer-levels.ts).
// `cockpitLevel` is how far the family has come on the cockpit's ladder (app/shared/levels.ts), from 1.
export type Session = { game: Game; phase: Phase; round: number; names: string[]; firefly: FireflyDirection; cockpit: CockpitDirection; cockpitLevel: number; platformerLevel: number;
  jamback: JambackDirection;
  madscan: MadscanDirection;
  voice: VoiceSetting; music: MusicSetting; look: Look; plan: ActivePlan | null;
  // The language of the phones and the TV, and of the narrator's fixed sentences.
  language: Language;
  // The family's active world: every game and screen takes on its look and words.
  world: World;
  // Set while the phase is `preflight`.
  preflight: Preflight | null;
  // A new Machine Room shows the welcome screen on the TV until the family marks onboarding done.
  welcome: Welcome;
  // Everyone who may play; `names` are the ones in the player slots now.
  people: Person[];
  // Set while the director's Dev lab page has the lab open; the TV then shows the lab instead of any game. Never saved.
  lab: Lab | null;
};
export type Welcome = 'showing' | 'done';
export const WELCOME_PATH = '/tv/welcome/';

// What the TV reports about itself, so the director can see the game without looking at the screen.
export type TvState = 'waiting' | 'playing' | 'paused' | 'won' | 'lost';
export type TvStatus = {
  // `score` is the game's own progress line, such as "◇ 2 / 4".
  game: Game; state: TvState; players: number; score: string; controllers: string[];
  fps: number; viewport: string; sound: 'on' | 'muted';
};

export type Command =
  | { type: 'start' }
  | { type: 'stop' }
  | { type: 'rename'; slot: number; name: string }
  | { type: 'people-set'; people: Person[] }
  | { type: 'select-game'; game: Game }
  | { type: 'firefly-release' }
  | { type: 'firefly-rain'; on: boolean }
  | { type: 'firefly-owl'; on: boolean }
  | { type: 'firefly-only'; colour: FireflyColour | null }
  | { type: 'tv-status'; status: TvStatus }
  | { type: 'cockpit-swap' }
  | { type: 'cockpit-break'; kind?: FaultKind }
  // A level on the cockpit's ladder: the next one after docking safely, or any one chosen on the director.
  | { type: 'cockpit-level'; level: number }
  | { type: 'platformer-level'; level: number }
  // Turns the Pi off, through the Pi helper; only a director page may ask.
  | { type: 'pi-shutdown' }
  | { type: 'cockpit-fix' }
  | { type: 'cockpit-repair'; action: RepairAction }
  | { type: 'cockpit-feedback'; feeling: Feeling }
  | { type: 'cockpit-horn' }
  | { type: 'cockpit-steer'; x: number; y: number }
  | { type: 'cockpit-view'; view: CockpitView }
  // Jamback: change the song's colour or part, switch a member of the band on or off, bring in a thing or let one go.
  | { type: 'jamback-colour'; colour: SongColour }
  | { type: 'jamback-part'; part: SongPart }
  | { type: 'jamback-slot'; slot: BandSlot; state: SlotState }
  | { type: 'jamback-thing'; sound: ThingSound }
  // A row of things lined up in front of a phone's camera, or set on the director, for one thing slot.
  | { type: 'jamback-row'; slot: ThingSlot; steps: ThingStep[] }
  | { type: 'jamback-clear'; slot: ThingSlot }
  // Madscan: a parent places eggs
  // on cards or finds one on trust (director). The searcher's phone grabs; the TV says what the grab caught. The live
  // picture's connection details pass between the searcher's phone and the TV, during a round only.
  | { type: 'madscan-place'; card: number; egg: Egg | null }
  | { type: 'madscan-found'; card: number }
  | { type: 'madscan-swap' }
  | { type: 'madscan-grab' }
  | { type: 'madscan-grabbed'; outcome: GrabOutcome; card: number | null }
  | { type: 'madscan-signal'; signal: PictureSignal }
  // The engineer's camera to the TV during a camera job in the cockpit, passed on like Madscan's.
  | { type: 'cockpit-signal'; signal: PictureSignal }
  | { type: 'voice-narrator'; narrator: 'on' | 'off' }
  | { type: 'voice-engine'; engine: VoiceEngine }
  | { type: 'set-language'; language: Language }
  | { type: 'welcome'; welcome: Welcome }
  // The lab, from the director's Dev lab page: open an experiment, close the lab, set what the controllers show, play a sound.
  | { type: 'lab-open'; experiment: Experiment }
  | { type: 'lab-close' }
  // The lab's own try of the preflight, which ends back in the lab; a `start` closes the lab and begins a round.
  | { type: 'lab-preflight' }
  | { type: 'lab-pad'; output: DualSenseOutput }
  | { type: 'lab-sound'; sound: LabSound }
  | { type: 'lab-screen'; test: ScreenTest }
  | { type: 'lab-visual'; visual: Visual }
  | { type: 'lab-deck-key'; index: number; key: DeckKey }
  | { type: 'lab-deck-brightness'; percent: number }
  | { type: 'lab-pico'; colour: string; pattern: PicoPattern }
  | { type: 'lab-pico-buzz' }
  | { type: 'lab-phone-buzz' }
  // A phone in the lab says what it senses; the server passes it to the TV.
  | { type: 'lab-phone-report'; report: PhoneReport }
  | { type: 'lab-listen' }
  | { type: 'lab-webcam'; state: 'on' | 'off' }
  | { type: 'lab-page'; layout: PageLayout }
  | { type: 'lab-parent-ask'; ask: { kind: 'colour'; colour: PartColour } | { kind: 'object'; object: FetchObject } }
  | { type: 'lab-parent-answer'; answer: 'yes' | 'no' }
  | { type: 'lab-midi-note'; note: number }
  | { type: 'lab-midi-chime' }
  // Asks Spotify to play and times how long until the speaker says it is playing.
  | { type: 'lab-speaker-time' }
  // The TV says what it did in the lab, for the Dev lab page.
  | { type: 'lab-tv-note'; text: string }
  // The live picture: a phone and the TV pass their connection details through the Pi, and the Dev lab page asks for a timing.
  | { type: 'lab-picture-signal'; signal: PictureSignal }
  | { type: 'lab-picture-delay' }
  // Music is chosen by the gamekeeper; the parent can resume, stop, change the volume, and shape each world's songs.
  | { type: 'music-resume' }
  | { type: 'music-pause' }
  | { type: 'music-volume'; percent: number }
  | { type: 'music-auto'; auto: 'on' | 'off' }
  // Keep the song playing now for the active world, or ban it there and skip it.
  | { type: 'music-keep-current'; mood: string }
  | { type: 'music-ban-current' }
  | { type: 'music-search'; query: string }
  | { type: 'music-keep'; song: Song }
  | { type: 'music-forget'; uri: string; list: 'kept' | 'banned' }
  // Setup mode. A null `apiKey` keeps the saved key; keys are never sent back to any page.
  | { type: 'setup-elevenlabs'; apiKey: string | null; voiceId: string; model: string }
  | { type: 'setup-elevenlabs-forget' }
  | { type: 'setup-spotify'; clientId: string; deviceName: string }
  | { type: 'setup-spotify-forget' }
  // The setup page asks for the recent activity log; new entries then arrive as they happen.
  | { type: 'activity-request' }
  // The gamekeeper chat. Disruptive actions wait for the parent's yes or no.
  | { type: 'gamekeeper-ask'; text: string }
  | { type: 'gamekeeper-confirm'; id: string; decision: 'yes' | 'no' }
  | { type: 'gamekeeper-history' }
  | { type: 'gamekeeper-clear' }
  // Moments in the TV games, for the storyteller. Only the event names in GAME_EVENTS are accepted.
  | { type: 'game-event'; game: Game; event: string; detail: string }
  // The storyteller: run, pause or stop it; steer it with a sentence; set up the campaign.
  | { type: 'story-mode'; mode: StoryMode }
  | { type: 'story-steer'; text: string }
  | { type: 'story-setup'; character: string; setting: string; ages: string }
  | { type: 'story-new' }
  | { type: 'story-next' }
  // The art director's look for the TV (validated like any command), or back to the game's usual look.
  | { type: 'art-look'; look: Look }
  | { type: 'art-reset' }
  // Ask the game designer for a plan for tonight.
  | { type: 'design-request'; brief: string }
  // Game plans: use one (switching the TV to its game), save one written by the parent, or delete one.
  | { type: 'plan-activate'; id: string }
  | { type: 'plan-save'; plan: GamePlan }
  | { type: 'plan-delete'; id: string }
  | { type: 'plan-clear' }
  // Set by the server after resolving a plan by id; never accepted from a client.
  | { type: 'plan-set'; plan: ActivePlan | null }
  // What the family owns and where they play (setup page).
  | { type: 'inventory-set'; inventory: Inventory }
  // The music keyboard: play the test chime, say whether it was heard, or learn the keyboard again from nothing.
  | { type: 'midi-chime' }
  | { type: 'midi-sound'; sound: Exclude<Sound, 'unknown'> }
  | { type: 'midi-forget' }
  // The family's printer and scanner: choose or forget one by address, look for them on the network, ask how they
  // are, scan a page, and keep or discard the scan. Pages are printed by posting them to /paper/print.
  | { type: 'paper-choose'; kind: PaperKind; url: string | null; name: string }
  | { type: 'paper-find' }
  | { type: 'paper-check' }
  | { type: 'paper-scan' }
  | { type: 'paper-scan-keep' }
  | { type: 'paper-scan-discard' }
  // The shelf of worlds: make one the active world, save one made or changed by the parent, or delete one.
  | { type: 'world-activate'; id: string }
  | { type: 'world-save'; world: World }
  | { type: 'world-delete'; id: string }
  // Ask the world builder for a new world from what the family imagines, or a change to the active one.
  | { type: 'world-build'; brief: string; change: boolean }
  // Set by the server after resolving a world by id; never accepted from a client.
  | { type: 'world-set'; world: World }
  // A device showed its part of the preflight. `preflight-set` and `preflight-done` come from the server only.
  | { type: 'preflight-ack'; part: CheckedPart }
  | { type: 'preflight-set'; preflight: Preflight }
  | { type: 'preflight-done' }
  // Gamekeeper setup. A null `apiKey` keeps the saved key.
  | { type: 'setup-gamekeeper'; provider: GamekeeperProvider; dailyCapEur: number; eurPerUsd: number }
  | { type: 'setup-anthropic'; apiKey: string }
  | { type: 'setup-anthropic-forget' }
  | { type: 'setup-openai'; apiKey: string }
  | { type: 'setup-openai-forget' }
  // Phones and the Pico panel say what they are, so the director can see them and they skip the health reports.
  | { type: 'hello'; device: 'phone'; seat: Seat }
  | { type: 'hello'; device: 'panel' }
  // Who is directing from this director, one of the people on the setup page, or nobody chosen. The name stays on
  // the Pi's screens and out of the activity log, which the gamekeeper reads.
  | { type: 'director-who'; person: string | null };

// Pi firmware flags: `now` is the current state, `sinceBoot` anything that happened since power-on.
export type ThrottleFlag = 'under-voltage' | 'frequency-capped' | 'throttled' | 'soft-temperature-limit';
export type WifiBand = '2.4 GHz' | '5 GHz' | '6 GHz';
export type Health = {
  release: string | null; uptimeSeconds: number; serverUptimeSeconds: number;
  load: number[]; cpus: number;
  memory: { totalBytes: number; availableBytes: number };
  disk: { totalBytes: number; freeBytes: number } | null;
  temperatureC: number | null;
  fan: { rpm: number; percent: number } | null;
  // From the Pi helper: the board's own draw summed over the power chip's rails (USB devices are not counted)
  // and the voltage arriving from the supply. Null when the helper is not installed or the Pi has no such chip.
  power: { watts: number; supplyVolts: number | null } | null;
  throttle: { now: ThrottleFlag[]; sinceBoot: ThrottleFlag[] } | null;
  // `band` comes from the Pi helper, outside the container; null when it is not installed or has not answered.
  wifi: { device: string; signalDbm: number; band: WifiBand | null } | null;
};
// A Stream Deck plugged into the Pi, if any.
export type DeckStatus = { model: string; keys: number } | null;
// A music keyboard or other MIDI controller plugged into the Pi, if any. `output` says whether it takes notes back,
// which a keyboard with its own sound plays; `profile` is what has been learnt about it (app/shared/midi-profile.ts).
export type MidiStatus = { name: string; output: 'present' | 'absent'; profile: MidiProfile } | null;
// `tv` is null when no TV has reported recently; `tvSeenSecondsAgo` says how stale the last report is.
// `directors` is who is directing, from each open director that has chosen someone.
export type Devices = { phones: Seat[]; panels: number; directors: string[] };
export type EngineState = 'ready' | 'missing' | 'not-set-up' | 'failing';
// `heard` is the last thing recognised, kept only briefly in memory so the director can check the microphone.
export type VoiceStatus = { piper: EngineState; elevenlabs: EngineState; whisper: EngineState; heard: { text: string; secondsAgo: number } | null };
// A song on Spotify. `mood` is the family's word for when it fits ("calm", "flying", "the finale").
export type Song = { title: string; artist: string; uri: string; mood: string };
// The songs the family kept for a world, and the ones never to play there.
export type WorldSongs = { kept: Song[]; banned: Song[] };
export const MAX_KEPT_SONGS = 60;
export const MAX_BANNED_SONGS = 200;
export const TRACK_URI = /^spotify:track:[A-Za-z0-9]{22}$/;
export type MusicStatus = {
  spotify: EngineState; device: string | null; error: string | null;
  playing: { title: string; artist: string; uri: string | null; paused: boolean } | null; volume: number | null;
  // The active world's songs, and the latest search from the Worlds page.
  songs: WorldSongs; found: Song[];
};
// What setup mode may show: whether keys are saved and their last characters, never the keys themselves.
export type SetupStatus = {
  elevenlabs: { key: 'saved' | 'missing'; keyEnding: string | null; voiceId: string | null; model: string };
  spotify: { clientId: string | null; linked: 'linked' | 'not-linked'; deviceName: string };
};
// The activity log kept in the Pi's database. Messages never hold keys, names or what a child said.
export type ActivityKind = 'system' | 'game' | 'setup' | 'device' | 'voice' | 'music' | 'gamekeeper' | 'lab';

// What the TV games tell the storyteller. `won` ends a chapter.
export const GAME_EVENTS: Record<Game, readonly string[]> = {
  platformer: ['diamond', 'fall', 'won'],
  firefly: ['catch', 'wrong-colour', 'hoot', 'won'],
  cockpit: ['fault', 'fixed', 'crash', 'ring', 'missed', 'won'],
  'jamback': ['colour', 'thing'],
  madscan: ['found', 'missed', 'won', 'time-up'],
};
export type StoryMode = 'on' | 'paused' | 'off';
// The music the art director asks for: carry on, stop, or these songs (looked up on Spotify by the Pi).
export type MusicChoice = { action: 'keep' } | { action: 'stop' } | { action: 'play'; songs: { title: string; artist: string }[] };
// What the art director decided for a chapter: the look, the music and why.
export type ArtDirection = { look: Look; music: MusicChoice; volume: number | null; why: string };
export type Chapter = {
  number: number; game: Game; title: string; goal: string; teaser: string; opening: string; finale: string; beats: string[];
  // The storyteller's brief for the art director, and what the art director made of it.
  artBrief: string; art: ArtDirection | null;
};
export type StoryStatus = {
  mode: StoryMode; character: string; setting: string; ages: string; title: string; summary: string;
  chapter: Chapter | null; thinking: boolean;
  // The newest first: what the storyteller said, and what it did and why.
  lines: { at: string; text: string }[]; moves: { at: string; text: string }[];
  steering: string[];
};

// The gamekeeper answers in layers: 0 without a model, 1 with a fast model, 2 with the main model.
export type GamekeeperProvider = 'claude' | 'openai';
export type Layer = 0 | 1 | 2;
// `chat` is the parent's conversation; `story` the storyteller running the campaign.
export type CallPurpose = 'chat' | 'story' | 'design';
export type CallUsage = {
  provider: GamekeeperProvider | 'local'; model: string; layer: Layer; purpose: CallPurpose;
  inputTokens: number; outputTokens: number; cacheReadTokens: number; cacheWriteTokens: number;
  // What the call cost in US dollars; zero for layer 0.
  costUsd: number;
};
export type ChatEntry = {
  id: string; at: string; role: 'parent' | 'gamekeeper' | 'action' | 'notice'; text: string;
  usage?: CallUsage[];
  confirm?: { state: 'waiting' | 'yes' | 'no' | 'expired' };
};
export type GamekeeperEvent =
  | { kind: 'entry'; entry: ChatEntry }
  | { kind: 'delta'; id: string; text: string }
  | { kind: 'busy'; busy: boolean };
export type UsageTotals = { calls: number; costUsd: number; inputTokens: number; outputTokens: number; cacheReadTokens: number; byLayer: Record<Layer, number> };
export type GamekeeperStatus = {
  provider: GamekeeperProvider; claude: EngineState; openai: EngineState; helper: 'ready' | 'missing';
  models: Record<GamekeeperProvider, { fast: string; main: string }>;
  dailyCapEur: number; eurPerUsd: number;
  today: UsageTotals; week: UsageTotals; month: UsageTotals;
  byModel: { model: string; calls: number; costUsd: number }[];
  keyEndings: Record<GamekeeperProvider, string | null>;
  byPurpose: { purpose: CallPurpose; calls: number; costUsd: number }[];
};
// `detail` holds longer text, such as what a model was asked and answered.
export type ActivityEntry = { id: number; at: string; kind: ActivityKind; message: string; detail?: string | null };
export type Status = { health: Health; tv: TvStatus | null; tvSeenSecondsAgo: number | null; deck: DeckStatus; midi: MidiStatus; devices: Devices;
  paper: PaperStatus;
  voice: VoiceStatus; music: MusicStatus; setup: SetupStatus; gamekeeper: GamekeeperStatus; story: StoryStatus;
  familyArt: FamilyArtStatus;
  // What is plugged into the Pi's USB ports, known or not (app/shared/usb.ts).
  usb: UsbDevice[];
  inventory: Inventory & { connected: Connected };
  plans: GamePlan[];
  worlds: WorldSummary[];
  // The last preflight's results, for Device status.
  preflight: PreflightReport | null;
  builder: { thinking: boolean; last: { worldId: string; name: string; why: string; at: string } | null; error: string | null };
  designer: { thinking: boolean; last: { planId: string; title: string; why: string; at: string } | null; error: string | null };
};

// `directorUrls` and `phoneUrls` are the addresses the TV shows, so laptops and phones on the home network
// can find them. Phones need HTTPS for the camera, so `phoneUrls` is empty when the Pi has no certificate.
// `kit` is the cockpit's cast for the repairer, so each screen knows which device does which repair.
export type ServerMessage =
  | { type: 'session'; session: Session; directorUrls: string[]; phoneUrls: string[]; kit: CockpitKit }
  | { type: 'status'; status: Status }
  | { type: 'cockpit-input'; input: CockpitInput }
  | { type: 'cockpit-view'; view: CockpitView }
  | { type: 'heard'; text: string }
  | { type: 'activity'; entries: ActivityEntry[]; mode: 'all' | 'new' }
  | { type: 'gamekeeper'; event: GamekeeperEvent }
  | { type: 'gamekeeper-history'; entries: ChatEntry[] }
  // A storyteller line for the TV to play; `url` serves it in the narrator's voice.
  | { type: 'narrate'; url: string; text: string }
  // Something a device did in the lab, for the TV and the Dev lab page. `at` is the server's clock in milliseconds.
  | { type: 'lab-event'; event: LabEvent; at: number }
  // Madscan's live picture: connection details between the searcher's phone and the TV.
  | { type: 'madscan-signal'; signal: PictureSignal }
  | { type: 'cockpit-signal'; signal: PictureSignal };

export const SOCKET_PATH = '/socket';
