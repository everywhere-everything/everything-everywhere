import { FIREFLY_COLOURS, GAMES, GAME_EVENTS, LIGHTS, FETCH_OBJECTS, MAX_MALFUNCTION, TIMES_OF_DAY, USUAL_LOOK, WEATHERS, MAX_NAME_LENGTH, MAX_PEOPLE, MAX_PLAYERS, PART_COLOURS, HUNT_COLOURS, SEATS, TRACK_URI } from '#shared/protocol.ts';
import { levelNumber } from '#shared/levels.ts';
import { platformerLevelNumber } from '#shared/platformer-levels.ts';
import type { CockpitView, Command, Look, Person, RepairAction, Session, Song, TvStatus } from '#shared/protocol.ts';
import { CLIENT_ID, DEFAULT_DEVICE } from './spotify.ts';
import { DEVICE_KINDS, type Inventory } from '#shared/capabilities.ts';
import { checkPlan } from '#shared/plans.ts';
import { BUILT_IN_WORLDS, DEFAULT_WORLD, checkWorld, type World } from '#shared/worlds.ts';
import { CHECKED_PARTS } from '#shared/preflight.ts';
import { DEFAULT_LANGUAGE, isLanguage } from '#shared/i18n.ts';
import { EXPERIMENTS, MAX_DECK_KEYS, MAX_TV_NOTE, PAGE_LAYOUTS, PICO_PATTERNS, SCREEN_TESTS, hexColour, isScene, openLab, parseDeckKey, parseLabSound, parsePadOutput, parsePhoneReport, parsePictureSignal } from '#shared/lab.ts';
import { QUIET_OUTPUT } from '#shared/dualsense.ts';
import { freshMadscan, isCard, isEgg, markFound, newRound, place, restoreMadscan, savedMadscan } from '#shared/madscan.ts';
import { bandSlot, bringThing, clearThing, freshJamback, setRow, setSlot, songColour, songPart, thingRow, thingSlot, thingSound } from '#shared/jamback.ts';

export const DEFAULT_ELEVENLABS_MODEL = 'eleven_multilingual_v2';
// Keys and IDs are single words of letters, digits and a few separators.
const secret = (value: unknown) => (typeof value === 'string' && /^[A-Za-z0-9_\-.]{1,200}$/.test(value.trim()) ? value.trim() : undefined);

export function createSession(): Session {
  return {
    game: 'platformer', phase: 'waiting', round: 0, names: Array(MAX_PLAYERS).fill(''), people: [],
    firefly: { rain: false, owl: false, only: null, releases: 0 },
    cockpit: { pilot: 'left', breaks: 0, fixes: 0, swaps: 0 },
    cockpitLevel: 1,
    platformerLevel: 1,
    jamback: freshJamback(),
    madscan: freshMadscan(),
    voice: { narrator: 'on', engine: 'elevenlabs' },
    language: DEFAULT_LANGUAGE,
    music: { auto: 'on' },
    look: USUAL_LOOK,
    plan: null,
    world: DEFAULT_WORLD,
    preflight: null,
    welcome: 'showing',
    lab: null,
  };
}

// The people list from the setup page or the database: names cleaned, empty ones and repeats dropped.
export function parsePeople(raw: unknown): Person[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const people: Person[] = [];
  for (const item of raw.slice(0, MAX_PEOPLE * 2)) {
    const name = cleanName((item as Record<string, unknown> | null)?.name);
    if (!name || people.some(person => person.name.toLowerCase() === name.toLowerCase())) continue;
    people.push({ name, title: (item as Record<string, unknown>).title === 'not-in-title' ? 'not-in-title' : 'in-title' });
  }
  return people.slice(0, MAX_PEOPLE);
}

// Names come from any device on the home network; keep them short, printable and on one line.
export function cleanName(value: unknown): string {
  if (typeof value !== 'string') return '';
  return Array.from(value.normalize('NFC').replace(/[\p{C}\s]+/gu, ' ').trim()).slice(0, MAX_NAME_LENGTH).join('').trim();
}

// A song from a page or the database: a Spotify track and a few words about it.
export function parseSong(raw: unknown): Song | undefined {
  if (typeof raw !== 'object' || raw === null) return undefined;
  const song = raw as Record<string, unknown>;
  if (typeof song.uri !== 'string' || !TRACK_URI.test(song.uri)) return undefined;
  const title = text(song.title, 120).trim();
  if (!title) return undefined;
  return { uri: song.uri, title, artist: text(song.artist, 120).trim(), mood: text(song.mood, 40).trim() };
}

// Anything that is not a well-formed command is ignored rather than trusted.
export function parseCommand(raw: unknown): Command | undefined {
  if (typeof raw !== 'object' || raw === null) return undefined;
  const message = raw as Record<string, unknown>;
  if (message.type === 'start' || message.type === 'stop') return { type: message.type };
  if (message.type === 'preflight-ack') {
    const part = CHECKED_PARTS.find(item => item === message.part);
    if (part) return { type: 'preflight-ack', part };
  }
  if (message.type === 'people-set') {
    const people = parsePeople(message.people);
    if (people) return { type: 'people-set', people };
  }
  if (message.type === 'rename' && Number.isInteger(message.slot) && typeof message.name === 'string') {
    const slot = message.slot as number;
    if (slot >= 0 && slot < MAX_PLAYERS) return { type: 'rename', slot, name: cleanName(message.name) };
  }
  if (message.type === 'select-game') {
    const game = GAMES.find(item => item === message.game);
    if (game) return { type: 'select-game', game };
  }
  if (message.type === 'firefly-release') return { type: 'firefly-release' };
  if ((message.type === 'firefly-rain' || message.type === 'firefly-owl') && typeof message.on === 'boolean') {
    return { type: message.type, on: message.on };
  }
  if (message.type === 'firefly-only') {
    const colour = FIREFLY_COLOURS.find(item => item === message.colour);
    if (colour || message.colour === null) return { type: 'firefly-only', colour: colour ?? null };
  }
  if (message.type === 'jamback-colour') {
    const colour = songColour(message.colour);
    if (colour) return { type: 'jamback-colour', colour };
  }
  if (message.type === 'jamback-part') {
    const part = songPart(message.part);
    if (part) return { type: 'jamback-part', part };
  }
  if (message.type === 'jamback-slot') {
    const slot = bandSlot(message.slot);
    if (slot && (message.state === 'on' || message.state === 'off')) return { type: 'jamback-slot', slot, state: message.state };
  }
  if (message.type === 'jamback-thing') {
    const sound = thingSound(message.sound);
    if (sound) return { type: 'jamback-thing', sound };
  }
  if (message.type === 'jamback-row') {
    const slot = thingSlot(message.slot);
    const steps = thingRow(message.steps);
    if (slot && steps) return { type: 'jamback-row', slot, steps };
  }
  if (message.type === 'jamback-clear') {
    const slot = thingSlot(message.slot);
    if (slot) return { type: 'jamback-clear', slot };
  }
  if (message.type === 'madscan-place' && isCard(message.card) && (message.egg === null || isEgg(message.egg))) return { type: 'madscan-place', card: message.card, egg: message.egg };
  if (message.type === 'madscan-found' && isCard(message.card)) return { type: 'madscan-found', card: message.card };
  if (message.type === 'madscan-swap' || message.type === 'madscan-grab') return { type: message.type };
  if (message.type === 'madscan-grabbed' && (message.outcome === 'found' || message.outcome === 'nothing') && (message.card === null || isCard(message.card))) {
    return { type: 'madscan-grabbed', outcome: message.outcome, card: message.outcome === 'found' ? message.card : null };
  }
  if (message.type === 'madscan-signal' || message.type === 'cockpit-signal') {
    const signal = parsePictureSignal(message.signal);
    if (signal) return { type: message.type, signal };
  }
  if (message.type === 'tv-status') {
    const status = parseTvStatus(message.status);
    if (status) return { type: 'tv-status', status };
  }
  if (message.type === 'pi-shutdown') return { type: 'pi-shutdown' };
  if (message.type === 'platformer-level' && Number.isInteger(message.level)) return { type: 'platformer-level', level: platformerLevelNumber(message.level) };
  if (message.type === 'cockpit-level' && Number.isInteger(message.level)) return { type: 'cockpit-level', level: levelNumber(message.level) };
  if (message.type === 'cockpit-break') {
    const kind = FAULT_KINDS.find(item => item === message.kind);
    return kind ? { type: 'cockpit-break', kind } : { type: 'cockpit-break' };
  }
  if (message.type === 'cockpit-swap' || message.type === 'cockpit-fix' || message.type === 'cockpit-horn') {
    return { type: message.type };
  }
  if (message.type === 'cockpit-repair') {
    const action = parseRepairAction(message.action);
    if (action) return { type: 'cockpit-repair', action };
  }
  if (message.type === 'cockpit-steer' && Number.isFinite(message.x) && Number.isFinite(message.y)) {
    const clamp = (value: number) => Math.round(Math.max(-1, Math.min(1, value)) * 100) / 100;
    return { type: 'cockpit-steer', x: clamp(message.x as number), y: clamp(message.y as number) };
  }
  if (message.type === 'cockpit-feedback' && (message.feeling === 'better' || message.feeling === 'worse')) {
    return { type: 'cockpit-feedback', feeling: message.feeling };
  }
  if (message.type === 'cockpit-view') {
    const view = parseCockpitView(message.view);
    if (view) return { type: 'cockpit-view', view };
  }
  if (message.type === 'voice-narrator' && (message.narrator === 'on' || message.narrator === 'off')) {
    return { type: 'voice-narrator', narrator: message.narrator };
  }
  if (message.type === 'voice-engine' && (message.engine === 'elevenlabs' || message.engine === 'piper')) {
    return { type: 'voice-engine', engine: message.engine };
  }
  if (message.type === 'set-language' && isLanguage(message.language)) return { type: 'set-language', language: message.language };
  if (message.type === 'welcome' && (message.welcome === 'showing' || message.welcome === 'done')) return { type: 'welcome', welcome: message.welcome };
  if (message.type === 'lab-open') {
    const experiment = EXPERIMENTS.find(item => item === message.experiment);
    if (experiment) return { type: 'lab-open', experiment };
  }
  if (message.type === 'lab-close' || message.type === 'lab-preflight') return { type: message.type };
  if (message.type === 'lab-pad') {
    const output = parsePadOutput(message.output);
    if (output) return { type: 'lab-pad', output };
  }
  if (message.type === 'lab-sound') {
    const sound = parseLabSound(message.sound);
    if (sound) return { type: 'lab-sound', sound };
  }
  if (message.type === 'lab-screen') {
    const test = SCREEN_TESTS.find(item => item === message.test);
    if (test) return { type: 'lab-screen', test };
  }
  if (message.type === 'lab-visual') {
    const visual = message.visual as Record<string, unknown> | null;
    const look = parseLook(visual?.look);
    if (look && isScene(visual?.scene)) return { type: 'lab-visual', visual: { scene: visual.scene, look } };
  }
  if (message.type === 'lab-deck-key' && Number.isInteger(message.index) && (message.index as number) >= 0 && (message.index as number) < MAX_DECK_KEYS) {
    const key = parseDeckKey(message.key);
    if (key) return { type: 'lab-deck-key', index: message.index as number, key };
  }
  if (message.type === 'lab-deck-brightness' && Number.isFinite(message.percent)) {
    return { type: 'lab-deck-brightness', percent: Math.round(Math.max(0, Math.min(100, message.percent as number))) };
  }
  if (message.type === 'lab-pico') {
    const colour = hexColour(message.colour);
    const pattern = PICO_PATTERNS.find(item => item === message.pattern);
    if (colour && pattern) return { type: 'lab-pico', colour, pattern };
  }
  if (message.type === 'lab-pico-buzz' || message.type === 'lab-phone-buzz' || message.type === 'lab-listen' || message.type === 'lab-midi-chime' || message.type === 'lab-speaker-time'
    || message.type === 'lab-picture-delay') {
    return { type: message.type };
  }
  if (message.type === 'lab-tv-note' && typeof message.text === 'string' && message.text.trim()) {
    return { type: 'lab-tv-note', text: text(message.text, MAX_TV_NOTE).replace(/[\p{C}]+/gu, ' ').trim() };
  }
  if (message.type === 'lab-picture-signal') {
    const signal = parsePictureSignal(message.signal);
    if (signal) return { type: 'lab-picture-signal', signal };
  }
  if (message.type === 'lab-phone-report') {
    const report = parsePhoneReport(message.report);
    if (report) return { type: 'lab-phone-report', report };
  }
  if (message.type === 'lab-webcam' && (message.state === 'on' || message.state === 'off')) return { type: 'lab-webcam', state: message.state };
  if (message.type === 'lab-page') {
    const layout = PAGE_LAYOUTS.find(item => item === message.layout);
    if (layout) return { type: 'lab-page', layout };
  }
  if (message.type === 'lab-parent-ask') {
    const ask = message.ask as Record<string, unknown> | null;
    const colour = PART_COLOURS.find(item => item === ask?.colour);
    const object = FETCH_OBJECTS.find(item => item === ask?.object);
    if (ask?.kind === 'colour' && colour) return { type: 'lab-parent-ask', ask: { kind: 'colour', colour } };
    if (ask?.kind === 'object' && object) return { type: 'lab-parent-ask', ask: { kind: 'object', object } };
  }
  if (message.type === 'lab-parent-answer' && (message.answer === 'yes' || message.answer === 'no')) return { type: 'lab-parent-answer', answer: message.answer };
  // Notes from C-1 to G9, as MIDI numbers them.
  if (message.type === 'lab-midi-note' && Number.isInteger(message.note) && (message.note as number) >= 0 && (message.note as number) <= 127) {
    return { type: 'lab-midi-note', note: message.note as number };
  }
  if (message.type === 'music-resume' || message.type === 'music-pause' || message.type === 'music-ban-current') return { type: message.type };
  if (message.type === 'music-volume' && Number.isFinite(message.percent)) {
    return { type: 'music-volume', percent: Math.round(Math.max(0, Math.min(100, message.percent as number))) };
  }
  if (message.type === 'music-keep-current') return { type: 'music-keep-current', mood: text(message.mood, 40).trim() };
  if (message.type === 'music-search' && typeof message.query === 'string' && message.query.trim()) return { type: 'music-search', query: text(message.query, 100).trim() };
  if (message.type === 'music-keep') {
    const song = parseSong(message.song);
    if (song) return { type: 'music-keep', song };
  }
  if (message.type === 'music-forget' && typeof message.uri === 'string' && TRACK_URI.test(message.uri) && (message.list === 'kept' || message.list === 'banned')) {
    return { type: 'music-forget', uri: message.uri, list: message.list };
  }
  if (message.type === 'music-auto' && (message.auto === 'on' || message.auto === 'off')) return { type: 'music-auto', auto: message.auto };
  if (message.type === 'midi-sound' && (message.sound === 'yes' || message.sound === 'no')) return { type: 'midi-sound', sound: message.sound };
  if (message.type === 'midi-chime' || message.type === 'midi-forget') return { type: message.type };
  if ((message.type === 'paper-choose') && (message.kind === 'printer' || message.kind === 'scanner') && (typeof message.url === 'string' || message.url === null)) {
    return { type: 'paper-choose', kind: message.kind, url: message.url === null ? null : (message.url as string).slice(0, 300), name: text(message.name, 80) };
  }
  if (message.type === 'paper-find' || message.type === 'paper-check' || message.type === 'paper-scan' || message.type === 'paper-scan-keep' || message.type === 'paper-scan-discard') {
    return { type: message.type };
  }
  if (message.type === 'setup-elevenlabs-forget' || message.type === 'setup-spotify-forget' || message.type === 'activity-request'
    || message.type === 'gamekeeper-history' || message.type === 'gamekeeper-clear' || message.type === 'setup-anthropic-forget' || message.type === 'setup-openai-forget') {
    return { type: message.type };
  }
  if (message.type === 'game-event') {
    const game = GAMES.find(item => item === message.game);
    if (game && typeof message.event === 'string' && GAME_EVENTS[game].includes(message.event)) {
      return { type: 'game-event', game, event: message.event, detail: text(message.detail, 40) };
    }
  }
  if (message.type === 'story-mode' && (message.mode === 'on' || message.mode === 'paused' || message.mode === 'off')) return { type: 'story-mode', mode: message.mode };
  if (message.type === 'story-steer' && typeof message.text === 'string' && message.text.trim()) return { type: 'story-steer', text: text(message.text, 200).trim() };
  if (message.type === 'story-setup') {
    const character = text(message.character, 60).trim(), setting = text(message.setting, 600).trim(), ages = text(message.ages, 40).trim();
    if (character && setting && ages) return { type: 'story-setup', character, setting, ages };
  }
  if (message.type === 'story-new' || message.type === 'story-next' || message.type === 'art-reset') return { type: message.type };
  if ((message.type === 'plan-activate' || message.type === 'plan-delete') && typeof message.id === 'string' && /^[a-z0-9-]{1,60}$/.test(message.id)) {
    return { type: message.type, id: message.id };
  }
  if (message.type === 'plan-clear') return { type: 'plan-clear' };
  if (message.type === 'design-request' && typeof message.brief === 'string') return { type: 'design-request', brief: text(message.brief, 600).trim() };
  if (message.type === 'plan-save') {
    const plan = checkPlan(message.plan);
    if (plan && plan.by !== 'built-in') return { type: 'plan-save', plan };
  }
  if ((message.type === 'world-activate' || message.type === 'world-delete') && typeof message.id === 'string' && /^[a-z0-9-]{1,60}$/.test(message.id)) {
    return { type: message.type, id: message.id };
  }
  if (message.type === 'world-build' && typeof message.brief === 'string' && message.brief.trim()) {
    return { type: 'world-build', brief: text(message.brief, 1200).trim(), change: message.change === true };
  }
  if (message.type === 'world-save') {
    const world = checkWorld(message.world);
    if (world && world.by !== 'built-in') return { type: 'world-save', world };
  }
  if (message.type === 'inventory-set') {
    const inventory = parseInventory(message.inventory);
    if (inventory) return { type: 'inventory-set', inventory };
  }
  if (message.type === 'art-look') {
    const look = parseLook(message.look);
    if (look) return { type: 'art-look', look };
  }
  if (message.type === 'gamekeeper-ask' && typeof message.text === 'string' && message.text.trim()) {
    return { type: 'gamekeeper-ask', text: message.text.replace(/[\p{Cc}]+/gu, ' ').slice(0, 1500) };
  }
  if (message.type === 'gamekeeper-confirm' && typeof message.id === 'string' && /^[0-9a-f-]{36}$/.test(message.id) && (message.decision === 'yes' || message.decision === 'no')) {
    return { type: 'gamekeeper-confirm', id: message.id, decision: message.decision };
  }
  if (message.type === 'setup-gamekeeper' && (message.provider === 'claude' || message.provider === 'openai')
    && Number.isFinite(message.dailyCapEur) && Number.isFinite(message.eurPerUsd)) {
    return {
      type: 'setup-gamekeeper', provider: message.provider,
      dailyCapEur: Math.max(0, Math.min(1000, message.dailyCapEur as number)), eurPerUsd: Math.max(0.1, Math.min(10, message.eurPerUsd as number)),
    };
  }
  if (message.type === 'setup-anthropic' || message.type === 'setup-openai') {
    const apiKey = secret(message.apiKey);
    if (apiKey) return { type: message.type, apiKey };
  }
  if (message.type === 'setup-elevenlabs') {
    const apiKey = message.apiKey === null ? null : secret(message.apiKey);
    const voiceId = secret(message.voiceId);
    const model = secret(message.model) ?? DEFAULT_ELEVENLABS_MODEL;
    if (apiKey !== undefined && voiceId) return { type: 'setup-elevenlabs', apiKey, voiceId, model };
  }
  if (message.type === 'setup-spotify' && typeof message.clientId === 'string' && CLIENT_ID.test(message.clientId.trim())) {
    return { type: 'setup-spotify', clientId: message.clientId.trim(), deviceName: text(message.deviceName, 60).replace(/\s+/g, ' ').trim() || DEFAULT_DEVICE };
  }
  if (message.type === 'director-who') {
    if (message.person === null) return { type: 'director-who', person: null };
    const person = cleanName(message.person);
    if (person) return { type: 'director-who', person };
  }
  if (message.type === 'hello' && message.device === 'panel') return { type: 'hello', device: 'panel' };
  if (message.type === 'hello' && message.device === 'phone') {
    const seat = SEATS.find(item => item === message.seat);
    if (seat) return { type: 'hello', device: 'phone', seat };
  }
  return undefined;
}

const record = (raw: unknown) => (typeof raw === 'object' && raw !== null ? raw as Record<string, unknown> : undefined);
const fraction = (value: unknown) => Number.isFinite(value) ? Math.max(0, Math.min(1, value as number)) : undefined;

// The family's own list: known device kinds with a count, and named places. Anything else is dropped.
export function parseInventory(raw: unknown): Inventory | undefined {
  const inventory = record(raw);
  if (!inventory || !Array.isArray(inventory.items) || !Array.isArray(inventory.places)) return undefined;
  const items = inventory.items.slice(0, DEVICE_KINDS.length).flatMap(entry => {
    const item = record(entry);
    const kind = DEVICE_KINDS.find(value => value === item?.kind);
    return kind ? [{ kind, count: count(item!.count, 20), note: text(item!.note, 80).trim() }] : [];
  }).filter((item, index, all) => all.findIndex(other => other.kind === item.kind) === index);
  const places = inventory.places.slice(0, 20).flatMap(entry => {
    const place = record(entry);
    const name = text(place?.name, 40).trim();
    return name ? [{ name, note: text(place!.note, 120).trim() }] : [];
  });
  return { items, places };
}

export function parseLook(raw: unknown): Look | undefined {
  const look = record(raw);
  const timeOfDay = TIMES_OF_DAY.find(item => item === look?.timeOfDay);
  const weather = WEATHERS.find(item => item === look?.weather);
  const light = LIGHTS.find(item => item === look?.light);
  if (!look || !timeOfDay || !weather || !light) return undefined;
  const title = typeof look.title === 'string' ? text(look.title, 60).trim() : '';
  return { timeOfDay, weather, light, title: title || null };
}

function parseRepairAction(raw: unknown): RepairAction | undefined {
  const action = record(raw);
  if (!action) return undefined;
  const colour = PART_COLOURS.find(item => item === action.colour);
  const hunt = HUNT_COLOURS.find(item => item === action.colour);
  if (action.kind === 'tighten' && colour) return { kind: 'tighten', colour };
  if (action.kind === 'part' && hunt) return { kind: 'part', colour: hunt };
  const object = FETCH_OBJECTS.find(item => item === action.object);
  if (action.kind === 'object' && object) return { kind: 'object', object };
  const level = fraction(action.level);
  if (action.kind === 'dial' && level !== undefined) return { kind: 'dial', level };
  return undefined;
}

const VIEW_STATES = ['waiting', 'flying', 'landed', 'crashed'] as const;
const REPAIR_OUTCOMES = ['fixed', 'progress', 'nothing', 'wrong'] as const;
const WRECKS = ['asteroid', 'engine'] as const;
const FAULT_KINDS = ['loose', 'worn', 'pressure', 'fetch'] as const;

function parseCockpitView(raw: unknown): CockpitView | undefined {
  const view = record(raw);
  const state = VIEW_STATES.find(item => item === view?.state);
  if (!view || !state) return undefined;
  const fault = record(view.fault);
  const kind = FAULT_KINDS.find(item => item === fault?.kind);
  const colour = PART_COLOURS.find(item => item === fault?.colour);
  const object = FETCH_OBJECTS.find(item => item === fault?.object);
  const repair = record(view.repair);
  const outcome = REPAIR_OUTCOMES.find(item => item === repair?.outcome);
  const hunt = HUNT_COLOURS.find(item => item === fault?.hunt);
  const code = kind === 'loose' && Array.isArray(fault?.code) ? fault.code.slice(0, 8).map(digit => Math.max(1, count(digit, PART_COLOURS.length))) : undefined;
  return {
    state,
    fault: kind && colour ? (object && kind === 'fetch' ? { kind, colour, object } : code ? { kind, colour, code, entered: count(fault?.entered, code.length) }
      : kind === 'worn' && hunt ? { kind, colour, hunt } : { kind, colour }) : null,
    fuse: Number.isFinite(view.fuse) ? Math.max(0, Math.min(600, view.fuse as number)) : null,
    wreck: WRECKS.find(item => item === view.wreck) ?? null,
    closeness: fraction(view.closeness) ?? null,
    malfunction: count(view.malfunction, MAX_MALFUNCTION),
    dial: fraction(view.dial) ?? 0.5,
    repair: outcome ? { n: count(repair?.n, 1_000_000), outcome } : null,
    rings: count(view.rings, 1000), secondsLeft: count(view.secondsLeft, 3600), best: count(view.best, 1000),
  };
}

const TV_STATES = ['waiting', 'playing', 'paused', 'won', 'lost'] as const;
const count = (value: unknown, max: number) => Number.isFinite(value) ? Math.max(0, Math.min(max, Math.round(value as number))) : 0;
const text = (value: unknown, max: number) => typeof value === 'string' ? value.replace(/[\p{C}]+/gu, ' ').slice(0, max) : '';

function parseTvStatus(raw: unknown): TvStatus | undefined {
  if (typeof raw !== 'object' || raw === null) return undefined;
  const status = raw as Record<string, unknown>;
  const state = TV_STATES.find(item => item === status.state);
  const game = GAMES.find(item => item === status.game);
  if (!state || !game) return undefined;
  return {
    game, state,
    players: count(status.players, MAX_PLAYERS),
    score: text(status.score, 40),
    controllers: Array.isArray(status.controllers) ? status.controllers.slice(0, 8).map(item => text(item, 80)) : [],
    fps: count(status.fps, 1000),
    viewport: text(status.viewport, 40),
    sound: status.sound === 'muted' ? 'muted' : 'on',
  };
}

export function applyCommand(session: Session, command: Command): Session {
  switch (command.type) {
    case 'start':
    case 'preflight-done': {
      // The lab's own preflight ends back in the lab; a start closes the lab and begins a round.
      if (session.lab && command.type === 'preflight-done') return { ...session, phase: 'waiting', preflight: null };
      const fresh = createSession();
      return {
        ...session, lab: null, phase: 'playing', preflight: null, round: session.round + 1, firefly: fresh.firefly, cockpit: { ...fresh.cockpit, pilot: session.cockpit.pilot },
        jamback: fresh.jamback, madscan: newRound(session.madscan),
      };
    }
    case 'preflight-set': return { ...session, phase: 'preflight', preflight: command.preflight };
    case 'preflight-ack': return session;
    case 'stop': return session.phase === 'waiting' ? session : { ...session, phase: 'waiting', preflight: null };
    case 'tv-status':
    case 'cockpit-repair':
    case 'cockpit-feedback':
    case 'cockpit-horn':
    case 'cockpit-steer':
    case 'cockpit-view':
    case 'hello':
    case 'director-who':
    case 'music-resume':
    case 'music-pause':
    case 'music-volume':
    case 'music-keep-current':
    case 'music-ban-current':
    case 'music-search':
    case 'music-keep':
    case 'music-forget':
    case 'setup-elevenlabs':
    case 'setup-elevenlabs-forget':
    case 'setup-spotify':
    case 'setup-spotify-forget':
    case 'midi-chime':
    case 'midi-sound':
    case 'midi-forget':
    case 'paper-choose':
    case 'paper-find':
    case 'paper-check':
    case 'paper-scan':
    case 'paper-scan-keep':
    case 'paper-scan-discard':
    case 'activity-request':
    case 'gamekeeper-ask':
    case 'gamekeeper-confirm':
    case 'gamekeeper-history':
    case 'gamekeeper-clear':
    case 'setup-gamekeeper':
    case 'setup-anthropic':
    case 'setup-anthropic-forget':
    case 'setup-openai':
    case 'setup-openai-forget':
    case 'game-event':
    case 'story-mode':
    case 'story-steer':
    case 'story-setup':
    case 'story-new':
    case 'story-next':
      return session;
    case 'inventory-set':
    case 'design-request':
    case 'plan-activate':
    case 'plan-save':
    case 'plan-delete':
      return session;
    case 'plan-clear': return session.plan ? { ...session, plan: null } : session;
    case 'plan-set': return { ...session, plan: command.plan };
    case 'world-activate':
    case 'world-build':
    case 'world-save':
    case 'world-delete':
      return session;
    case 'world-set': return { ...session, world: command.world };
    case 'art-look': return { ...session, look: command.look };
    case 'art-reset': return session.look === USUAL_LOOK ? session : { ...session, look: USUAL_LOOK };
    case 'voice-narrator': return session.voice.narrator === command.narrator ? session : { ...session, voice: { ...session.voice, narrator: command.narrator } };
    case 'voice-engine': return session.voice.engine === command.engine ? session : { ...session, voice: { ...session.voice, engine: command.engine } };
    case 'set-language': return session.language === command.language ? session : { ...session, language: command.language };
    case 'welcome': return session.welcome === command.welcome ? session : { ...session, welcome: command.welcome };
    case 'music-auto': return session.music.auto === command.auto ? session : { ...session, music: { auto: command.auto } };
    // The players swap seats in the room; the devices keep their jobs, so this only asks.
    case 'cockpit-swap': return { ...session, cockpit: { ...session.cockpit, swaps: session.cockpit.swaps + 1 } };
    case 'platformer-level': return session.platformerLevel === command.level ? session : { ...session, platformerLevel: command.level };
    case 'cockpit-level': return session.cockpitLevel === command.level ? session : { ...session, cockpitLevel: command.level };
    case 'cockpit-break': return { ...session, cockpit: { ...session.cockpit, breaks: session.cockpit.breaks + 1, breakKind: command.kind ?? null } };
    case 'cockpit-fix': return { ...session, cockpit: { ...session.cockpit, fixes: session.cockpit.fixes + 1 } };
    // A new game starts at its own waiting screen, with the director's levers reset; names and settings stay.
    case 'select-game': {
      if (session.game === command.game) return session;
      const { names, people, round, voice, music, world, language, welcome, lab, madscan } = session;
      return { ...createSession(), game: command.game, names, people, round, voice, music, world, language, welcome, lab, madscan: newRound(madscan) };
    }
    case 'firefly-release': return { ...session, firefly: { ...session.firefly, releases: session.firefly.releases + 1 } };
    case 'firefly-rain': return session.firefly.rain === command.on ? session : { ...session, firefly: { ...session.firefly, rain: command.on } };
    case 'firefly-owl': return session.firefly.owl === command.on ? session : { ...session, firefly: { ...session.firefly, owl: command.on } };
    case 'firefly-only': return session.firefly.only === command.colour ? session : { ...session, firefly: { ...session.firefly, only: command.colour } };
    case 'jamback-colour': return session.jamback.colour === command.colour ? session : { ...session, jamback: { ...session.jamback, colour: command.colour } };
    case 'jamback-part': return session.jamback.part === command.part ? session : { ...session, jamback: { ...session.jamback, part: command.part } };
    case 'jamback-slot': return { ...session, jamback: setSlot(session.jamback, command.slot, command.state) };
    case 'jamback-thing': return { ...session, jamback: bringThing(session.jamback, command.sound) };
    case 'jamback-row': return { ...session, jamback: setRow(session.jamback, command.slot, command.steps) };
    case 'jamback-clear': return { ...session, jamback: clearThing(session.jamback, command.slot) };
    // Opening the lab stops a round in play; the controllers start quiet in every experiment.
    case 'lab-open':
      if (session.lab?.experiment === command.experiment) return session;
      // Switching experiments keeps the lab's other settings; the controllers go quiet again.
      return { ...session, phase: 'waiting', preflight: null, lab: session.lab ? { ...session.lab, experiment: command.experiment, pad: QUIET_OUTPUT } : openLab(command.experiment, QUIET_OUTPUT) };
    case 'lab-close': return session.lab ? { ...session, lab: null } : session;
    case 'lab-preflight': return session;
    case 'lab-pad': return session.lab ? { ...session, lab: { ...session.lab, pad: command.output } } : session;
    case 'lab-sound': return session.lab ? { ...session, lab: { ...session.lab, cue: { n: (session.lab.cue?.n ?? 0) + 1, sound: command.sound } } } : session;
    case 'lab-screen': return session.lab ? { ...session, lab: { ...session.lab, screen: command.test } } : session;
    case 'lab-visual': return session.lab ? { ...session, lab: { ...session.lab, visual: command.visual } } : session;
    case 'lab-deck-key': return session.lab ? { ...session, lab: { ...session.lab, deck: { ...session.lab.deck, keys: session.lab.deck.keys.with(command.index, command.key) } } } : session;
    case 'lab-deck-brightness': return session.lab ? { ...session, lab: { ...session.lab, deck: { ...session.lab.deck, brightness: command.percent } } } : session;
    case 'lab-pico': return session.lab ? { ...session, lab: { ...session.lab, pico: { ...session.lab.pico, colour: command.colour, pattern: command.pattern } } } : session;
    case 'lab-pico-buzz': return session.lab ? { ...session, lab: { ...session.lab, pico: { ...session.lab.pico, buzz: session.lab.pico.buzz + 1 } } } : session;
    case 'lab-phone-buzz': return session.lab ? { ...session, lab: { ...session.lab, phoneBuzz: session.lab.phoneBuzz + 1 } } : session;
    case 'lab-listen': return session.lab ? { ...session, lab: { ...session.lab, listen: session.lab.listen + 1 } } : session;
    case 'lab-picture-delay': return session.lab ? { ...session, lab: { ...session.lab, pictureDelay: session.lab.pictureDelay + 1 } } : session;
    case 'lab-webcam': return session.lab ? { ...session, lab: { ...session.lab, webcam: command.state } } : session;
    case 'lab-page': return session.lab ? { ...session, lab: { ...session.lab, page: command.layout } } : session;
    case 'lab-parent-ask': return session.lab ? { ...session, lab: { ...session.lab, ask: { ...command.ask, n: (session.lab.ask?.n ?? 0) + 1, answer: 'waiting' } } } : session;
    case 'lab-parent-answer': return session.lab?.ask?.answer === 'waiting' ? { ...session, lab: { ...session.lab, ask: { ...session.lab.ask, answer: command.answer } } } : session;
    case 'madscan-place': return { ...session, madscan: place(session.madscan, command.card, command.egg) };
    case 'madscan-found': return session.phase === 'playing' ? { ...session, madscan: markFound(session.madscan, command.card) } : session;
    // The players swap places in the room: the other seat's phone becomes the searcher's.
    case 'madscan-swap': return { ...session, madscan: { ...session.madscan, searcher: session.madscan.searcher === 'left' ? 'right' : 'left', swaps: session.madscan.swaps + 1 } };
    case 'madscan-grab': return session.phase === 'playing' ? { ...session, madscan: { ...session.madscan, grabs: session.madscan.grabs + 1 } } : session;
    case 'madscan-grabbed': {
      if (session.phase !== 'playing') return session;
      const madscan = { ...session.madscan, grab: { n: session.madscan.grabs, outcome: command.outcome } };
      return { ...session, madscan: command.card === null ? madscan : markFound(madscan, command.card) };
    }
    case 'madscan-signal':
    case 'cockpit-signal':
    case 'pi-shutdown': return session;
    case 'lab-phone-report':
    case 'lab-tv-note':
    case 'lab-midi-note':
    case 'lab-midi-chime':
    case 'lab-speaker-time': return session;
    case 'people-set': return { ...session, people: command.people };
    case 'rename': {
      if (session.names[command.slot] === command.name) return session;
      const names = session.names.with(command.slot, command.name);
      return { ...session, names };
    }
  }
}

// The family's part of the session (game, names, voice and music settings) is kept in the database;
// a restart begins at the waiting screen with those restored. Anything odd is ignored.
export function familyOf(session: Session) {
  return { game: session.game, names: session.names, people: session.people, language: session.language, voice: session.voice, music: session.music, plan: session.plan, world: session.world.id, welcome: session.welcome, madscan: savedMadscan(session.madscan), cockpitLevel: session.cockpitLevel, platformerLevel: session.platformerLevel };
}

// `worlds` is the shelf the saved world id is looked up on.
export function restoreSession(saved: { game: string; names: string[]; people?: unknown; language?: unknown; voice: unknown; music: unknown; plan?: unknown; world?: unknown; welcome?: unknown; madscan?: unknown; cockpitLevel?: unknown; platformerLevel?: unknown } | undefined, worlds: World[] = BUILT_IN_WORLDS): Session {
  const fresh = createSession();
  if (!saved) return fresh;
  const game = GAMES.find(item => item === saved.game) ?? fresh.game;
  const names = Array.from({ length: MAX_PLAYERS }, (_, slot) => cleanName(Array.isArray(saved.names) ? saved.names[slot] : ''));
  const voice = saved.voice as Record<string, unknown> | null;
  const music = saved.music as Record<string, unknown> | null;
  return {
    ...fresh, game, names, people: parsePeople(saved.people) ?? [],
    language: isLanguage(saved.language) ? saved.language : fresh.language,
    voice: {
      narrator: voice?.narrator === 'off' ? 'off' : 'on',
      engine: voice?.engine === 'piper' ? 'piper' : 'elevenlabs',
    },
    music: { auto: music?.auto === 'off' ? 'off' : 'on' },
    plan: restorePlan(saved.plan, game),
    world: worlds.find(world => world.id === saved.world) ?? fresh.world,
    // A family saved before the welcome screen existed is already set up.
    welcome: saved.welcome === 'showing' ? 'showing' : 'done',
    madscan: restoreMadscan(saved.madscan),
    cockpitLevel: levelNumber(saved.cockpitLevel),
    platformerLevel: platformerLevelNumber(saved.platformerLevel),
  };
}

// A saved plan comes back only if it still passes its module's checks and matches the saved game.
function restorePlan(raw: unknown, game: Session['game']): Session['plan'] {
  const plan = checkPlan(raw);
  if (!plan || plan.game !== game) return null;
  const { id, title, parameters, levers, checklist } = plan;
  return { id, title, game, parameters, levers, checklist };
}
