import { createWorld, stepWorld, pauseWorld, restartWorld, secondsLeft, DT, DEFAULT_SETTINGS, type CockpitSettings, type Inputs } from './world.ts';
import { render } from './render.ts';
import type { View3d } from './view3d.ts';
import { PictureReceiver, type PictureState } from '#shared/picture-receiver.ts';
import { missionStep, missionText, useLine } from './mission.ts';
import { cockpitView, noteRepair, type LastRepair } from './view.ts';
import { joltFor, outputFor, pilotFrom, repairFrom, type Jolt } from './controls.ts';
import type { DualSenseState } from '#shared/dualsense.ts';
import { CockpitSound } from './sound.ts';
import { DirectorLink } from '#shared/director-link.ts';
import { DualSenses } from '#shared/dualsense-hid.ts';
import { PreflightShow } from '#shared/preflight-show.ts';
import { QUIET_OUTPUT } from '#shared/dualsense.ts';
import { Narrator } from '#shared/narrator.ts';
import { PushToTalk } from '#shared/push-to-talk.ts';
import { showHearing } from '#shared/caption.ts';
import { t, getLanguage } from '#shared/i18n.ts';
import { LookLayer } from '#shared/look.ts';
import type { WorldEvent } from './world.ts';
import { PART_COLOURS, SEATS } from '#shared/protocol.ts';
import { accepts } from '#shared/binding.ts';
import { cockpitLevel, MAX_LEVEL } from '#shared/levels.ts';
import type { DeviceKind } from '#shared/capabilities.ts';
import type { CockpitDirection, RepairAction, Session } from '#shared/protocol.ts';

const get = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = get<HTMLCanvasElement>('game');
const ctx = canvas.getContext('2d')!;
// The cockpit is drawn in 3D once Three.js has loaded, and stays 2D without WebGL or with `?view=2d`.
let view3d: View3d | null = null;
if (new URLSearchParams(location.search).get('view') !== '2d') {
  void import('./view3d.ts').then(({ View3d }) => {
    try { view3d = new View3d(canvas.parentElement!, canvas); } catch (error) { console.warn('Cockpit stays 2D:', error); }
  });
}
const sound = new CockpitSound();
const pads = new DualSenses();
const director = new DirectorLink('cockpit');
// The engineer's camera during a camera job (worn parts and objects to find), shown on the TV like Madscan's.
// It sits on the page behind the canvas: Chrome pauses a muted video it thinks is off screen, and then no frames arrive.
const cameraVideo = document.createElement('video');
cameraVideo.className = 'camera-feed';
cameraVideo.setAttribute('aria-hidden', 'true');
document.body.append(cameraVideo);
let picture: PictureState = 'waiting';
const receiver = new PictureReceiver(cameraVideo, signal => director.send({ type: 'cockpit-signal', signal }), state => { picture = state; });
director.onMessage = message => { if (message.type === 'cockpit-signal') receiver.signal(message.signal); };
const cameraJob = () => world.fault?.kind === 'worn' || world.fault?.kind === 'fetch';
const preflight = new PreflightShow(director, () => pads.pads);
const CALM: CockpitDirection = { pilot: 'left', breaks: 0, fixes: 0, swaps: 0 };
const narrator = new Narrator(() => director.session);
const look = new LookLayer();
const talk = new PushToTalk();
talk.onChange = showHearing();
let muteHeld = false;
let optionsHeld = false;
// Other ways to fly and repair (docs/proposals/mix-and-match.md): a phone held as a yoke, any other gamepad,
// and a second DualSense as the repairer's kit.
let phoneSteer = { x: 0, y: 0, at: 0 };
const PHONE_STEER_MS = 400;
let repairPrevious: DualSenseState | undefined;
let repairDial: number | null = null;
const gamepadPrevious: boolean[] = [];
// The latest repair attempt's outcome, shared with the phones so the repairer sees what each try did.
let swapUntil = 0;
const SWAP_NOTICE_MS = 9000;
let lastRepair: LastRepair = null;

// The best number of rings in one flight, kept on this TV.
const BEST_KEY = 'machine-room.cockpit.best';
function loadBest(): number {
  try { return Math.max(0, Math.floor(Number(localStorage.getItem(BEST_KEY)) || 0)); } catch { return 0; }
}
function saveBest(rings: number) {
  try { localStorage.setItem(BEST_KEY, String(rings)); } catch { /* private mode */ }
}
let best = loadBest();
// Set when the flight just ended with more rings than any before it.
let beatBest = false;

let world = createWorld(Date.now() >>> 0);
let names: string[] = [];
let round: number | undefined;
let startRequested = false;
let accumulator = 0;
let lastTime = 0;
let lastReport = 0;
let framesSinceReport = 0;
let lastView = '';
let lastViewAt = 0;
let hornUntil = 0;
let jolt: Jolt | undefined;
// Repairs and honks wait here until the next tick of the world.
let actions: RepairAction[] = [];
let horn = false;
const keys = new Set<string>();

const direction = (): CockpitDirection => director.session?.cockpit ?? CALM;
const waiting = () => director.mode !== 'standalone' && director.session?.phase !== 'playing';
// After a crash or docking a new flight can start, once the end has been on screen for a moment.
const END_PAUSE_MS = 1500;
let endedAt = 0;
const over = () => !waiting() && world.flight !== 'flying';
const canStart = (time: number) => waiting() || (over() && director.mode !== 'standalone' && time - endedAt > END_PAUSE_MS);
const pilotSeat = () => direction().pilot;
// Each repair comes from the one device cast for it; the server already checks the phones, panel, deck and music keyboard.
const fromHere = (device: DeviceKind) => (action: RepairAction) => !director.kit || accepts(director.kit, action.kind, device);

// The flight is set up by the family's level on the ladder (app/shared/levels.ts), or by a game plan while one is
// active (app/shared/plans.ts), which then stands in for the ladder.
const planned = (session: Session | undefined) => session?.plan?.game === 'cockpit';
function settingsFrom(session: Session): CockpitSettings {
  if (!planned(session)) return cockpitLevel(session.cockpitLevel).settings;
  const parameters = session.plan!.parameters;
  const number = (name: string, fallback: number) => (typeof parameters[name] === 'number' ? parameters[name] as number : fallback);
  const faults = Array.isArray(parameters.faults) ? parameters.faults as CockpitSettings['faults'] : DEFAULT_SETTINGS.faults;
  return {
    seconds: number('seconds', DEFAULT_SETTINGS.seconds), faults,
    faultGap: { min: number('faultGapMin', DEFAULT_SETTINGS.faultGap.min), max: number('faultGapMax', DEFAULT_SETTINGS.faultGap.max) },
    fuse: { quick: number('fuseQuick', DEFAULT_SETTINGS.fuse.quick), search: number('fuseSearch', DEFAULT_SETTINGS.fuse.search) },
    codeLength: number('codeLength', DEFAULT_SETTINGS.codeLength), asteroidGap: number('asteroidGap', DEFAULT_SETTINGS.asteroidGap),
  };
}
// Docking safely on the ladder opens the next level; this flight's level, and whether it opened one.
const level = () => director.session?.cockpitLevel ?? 1;
let flownLevel = 1;
let opened = false;
// The ladder was finished on this flight, so the end screen is a party with confetti.
let partying = false;

director.onSession = (session: Session) => {
  // The players swap seats in the room: the TV says so and shows it for a while, and nothing changes on the devices.
  const before = director.session;
  if (before && session.phase === 'playing' && session.round === round && session.cockpit.swaps > before.cockpit.swaps) {
    narrator.say('cockpit-swap');
    swapUntil = performance.now() + SWAP_NOTICE_MS;
  }
  names = session.names;
  if (session.phase === 'waiting') startRequested = false;
  if (session.phase !== 'playing' && receiver.connection) receiver.hangUp('quiet');
  if (session.phase === 'playing' && session.round !== round) {
    round = session.round;
    startRequested = false;
    world = restartWorld(world, session.cockpit, settingsFrom(session));
    accumulator = 0;
    beatBest = false;
    lastRepair = null;
    flownLevel = session.cockpitLevel;
    opened = false;
    partying = false;
    sound.start();
    narrator.say('cockpit-start');
    look.roundStarted(performance.now());
  }
};
director.onNarrate = url => narrator.play(url);
director.onInput = input => {
  if (input.kind === 'steer') phoneSteer = { x: input.x, y: input.y, at: performance.now() };
  if (input.kind === 'repair') actions.push(input.action);
  if (input.kind === 'horn') horn = true;
};
director.connect();
const startFromTv = () => {
  if (startRequested) return;
  startRequested = true;
  director.send({ type: 'start' });
};

void pads.start();
get('connect').onclick = () => void pads.request();

window.addEventListener('keydown', event => {
  keys.add(event.code);
  if (event.code === 'KeyM') narrator.muted = sound.muted = !sound.muted;
  if (event.code === 'KeyV' && !event.repeat) void talk.start();
  if (event.code === 'Slash' || event.key === '?') toggleDiagnostics();
  if (event.code === 'Enter' && canStart(performance.now())) startFromTv();
  if ((event.code === 'KeyP' || event.code === 'Escape') && !waiting()) world = pauseWorld(world, !world.paused);
  if (event.code === 'KeyH') horn = true;
  // Development stand-ins for the Pico panel and the repairer's phone.
  const digit = /^Digit([1-4])$/.exec(event.code);
  const typed: RepairAction[] = [];
  if (digit) typed.push({ kind: event.shiftKey ? 'part' : 'tighten', colour: PART_COLOURS[Number(digit[1]) - 1] });
  if (event.code === 'BracketLeft' || event.code === 'BracketRight') {
    typed.push({ kind: 'dial', level: Math.max(0, Math.min(1, world.dial + (event.code === 'BracketLeft' ? -0.05 : 0.05))) });
  }
  actions.push(...typed.filter(fromHere('keyboard')));
});
window.addEventListener('keyup', event => {
  keys.delete(event.code);
  if (event.code === 'KeyV') void talk.stop();
});
window.addEventListener('wheel', event => { if (event.ctrlKey) event.preventDefault(); }, { passive: false });
get('continue').onclick = () => { if (canStart(performance.now())) startFromTv(); else world = pauseWorld(world, false); };
function toggleDiagnostics() {
  const panel = get('diagnostics');
  panel.hidden = !panel.hidden;
}

// With two controllers, the first is the left seat's and the second the right's; with one, it always flies.
const pilotPad = () => (pads.pads.length > 1 ? pads.pads[SEATS.indexOf(pilotSeat())] : pads.pads[0]);

// A DualSense also shows up as an ordinary gamepad; only other makes count here.
const otherGamepad = () => (navigator.getGamepads?.() ?? []).find(pad => pad && pad.mapping === 'standard' && !/dualsense|wireless controller|054c/i.test(pad.id)) ?? undefined;
// Standard mapping: 0 bottom, 1 right, 2 left, 3 top; the colours of a common gamepad's buttons.
const GAMEPAD_COLOURS = ['green', 'red', 'blue', 'yellow'] as const;

// The other controller (when there are two) is the repairer's kit; any other gamepad is one too, while a DualSense flies.
function repairInputs(): RepairAction[] {
  const repairPad = pads.pads.length > 1 ? pads.pads.find(pad => pad !== pilotPad()) : undefined;
  const found: RepairAction[] = [];
  if (repairPad?.state) {
    const { actions: fromPad, dial } = repairFrom(repairPad.state, repairPrevious, repairDial);
    repairPrevious = repairPad.state;
    repairDial = dial;
    found.push(...fromPad.filter(fromHere('dualsense')));
  }
  const gamepad = otherGamepad();
  if (gamepad && pads.pads.length > 0) {
    GAMEPAD_COLOURS.forEach((colour, index) => {
      const down = Boolean(gamepad.buttons[index]?.pressed);
      const action: RepairAction = { kind: gamepad.buttons[5]?.pressed ? 'part' : 'tighten', colour };
      if (down && !gamepadPrevious[index] && fromHere('gamepad')(action)) found.push(action);
      gamepadPrevious[index] = down;
    });
  }
  return found;
}

function gatherInputs(): Inputs {
  const pad = pilotPad();
  const gamepad = pads.pads.length === 0 ? otherGamepad() : undefined;
  const dead = (value: number | undefined) => (Math.abs(value ?? 0) < 0.15 ? 0 : value ?? 0);
  const phone = performance.now() - phoneSteer.at < PHONE_STEER_MS ? phoneSteer : { x: 0, y: 0 };
  const fromPad = pad?.state ? pilotFrom(pad.state)
    : gamepad ? { x: dead(gamepad.axes[0]), y: dead(gamepad.axes[1]) }
    : phone;
  const axis = (minus: string[], plus: string[]) => (plus.some(k => keys.has(k)) ? 1 : 0) - (minus.some(k => keys.has(k)) ? 1 : 0);
  listenWhileMuteHeld();
  const inputs: Inputs = {
    pilot: { x: fromPad.x || axis(['ArrowLeft', 'KeyA'], ['ArrowRight', 'KeyD']), y: fromPad.y || axis(['ArrowUp', 'KeyW'], ['ArrowDown', 'KeyS']) },
    actions: [...actions, ...repairInputs()], horn,
  };
  actions = [];
  horn = false;
  return inputs;
}

// Holding any controller's mute button records speech for the Pi to recognise.
function listenWhileMuteHeld() {
  const held = pads.pads.some(pad => pad.state?.buttons.mute);
  if (held && !muteHeld) void talk.start();
  if (!held && muteHeld) void talk.stop();
  muteHeld = held;
}

// What the storyteller hears about: faults, repairs and rings, and docking as the win.
function tellStoryteller(event: WorldEvent) {
  if (event.kind === 'fault') director.event('fault', `${event.colour} ${event.fault}${event.object ? ` ${event.object}` : ''}`);
  if (event.kind === 'fixed') director.event('fixed');
  if (event.kind === 'crash') director.event('crash', `${event.wreck === 'engine' ? 'the engine blew up' : 'an asteroid'} after ${world.collected} rings`);
  if (event.kind === 'ring') director.event('ring', `${world.collected}`);
  if (event.kind === 'missed') director.event('missed');
  if (event.kind === 'landed') director.event('won', `${world.collected} rings in ${world.settings.seconds} seconds`);
}

function narrate(event: WorldEvent) {
  if (event.kind === 'fault') {
    narrator.say(event.fault === 'pressure' ? 'cockpit-pressure' : `cockpit-${event.fault}-${event.object ?? event.colour}`);
    const use = useLine(event.fault, director.kit);
    if (use) narrator.say(use);
  }
  if (event.kind === 'fixed') narrator.say('cockpit-fixed');
  if (event.kind === 'landed') narrator.say('cockpit-docked');
  if (event.kind === 'crash') narrator.say(event.wreck === 'engine' ? 'cockpit-exploded' : 'cockpit-crash');
}

function feedback(now: number) {
  jolt = joltFor(world.events, now, jolt);
  if (preflight.active()) return;
  const pilot = pilotPad();
  for (const pad of pads.pads) {
    const role = pad === pilot ? 'pilot' : pads.pads.length > 1 ? 'repair' : 'resting';
    const output = waiting() ? { ...QUIET_OUTPUT, lightbar: { r: 40, g: 40, b: 60 } } : outputFor(world, role, now, jolt);
    // The mute light glows steadily while the microphone listens.
    pad.set(talk.state === 'listening' ? { ...output, micLed: 'on' } : output);
  }
}

// Phones and the Pico panel see the engine through this view; only changes are sent, at most ten a second.
function shareView(time: number) {
  const view = cockpitView(world, waiting(), lastRepair, best);
  const text = JSON.stringify(view);
  if (text === lastView || time - lastViewAt < 100) return;
  lastView = text; lastViewAt = time;
  director.send({ type: 'cockpit-view', view });
}

function report(time: number) {
  framesSinceReport++;
  if (time - lastReport < 2000) return;
  const fps = lastReport ? Math.round((framesSinceReport * 1000) / (time - lastReport)) : 0;
  lastReport = time; framesSinceReport = 0;
  const pixels = (n: number) => Math.round(n * devicePixelRatio);
  director.send({ type: 'tv-status', status: {
    game: 'cockpit', state: waiting() ? 'waiting' : world.flight === 'docked' ? 'won' : world.flight === 'crashed' ? 'lost' : world.paused ? 'paused' : 'playing',
    players: 2, // The status line is cut at 40 characters, so the camera's state comes first while a camera job is open.
    score: `${cameraJob() ? `camera ${picture}${cameraVideo.videoWidth ? ` ${cameraVideo.videoWidth}×${cameraVideo.videoHeight}` : ''}, ` : ''}rings ${world.collected}, ${secondsLeft(world)} s left, level ${level()}`,
    controllers: pads.pads.map(pad => `${pad.name} (${pad.transport}${pad.state ? `, battery ${pad.state.battery.percent}%` : ''})`),
    fps, viewport: `${pixels(screen.width)}×${pixels(screen.height)}`, sound: sound.muted ? 'muted' : 'on',
  } });
}

// Confetti for the party: pieces in the part colours, falling at their own pace, made once.
function confetti(on: boolean) {
  const overlay = get('overlay');
  overlay.classList.toggle('party', on);
  if (!on || overlay.querySelector('.confetti')) return;
  const layer = document.createElement('div');
  layer.className = 'confetti';
  layer.setAttribute('aria-hidden', 'true');
  const colours = ['#d2493b', '#f2c53d', '#5fa055', '#4f86c6', '#ef8a2e'];
  for (let i = 0; i < 90; i++) {
    const piece = document.createElement('span');
    piece.style.left = `${(i * 37) % 100}%`;
    piece.style.background = colours[i % colours.length];
    piece.style.animationDuration = `${3 + (i % 7) * 0.45}s`;
    piece.style.animationDelay = `${-((i * 0.53) % 5)}s`;
    piece.style.transform = `rotate(${(i * 47) % 360}deg)`;
    piece.style.setProperty('--i', String((i * 61) % 100));
    layer.append(piece);
  }
  overlay.prepend(layer);
}

function updateOverlay() {
  const show = waiting() || world.paused || world.flight !== 'flying';
  get('overlay').hidden = !show;
  confetti(show && world.flight === 'docked' && partying);
  if (!show) return;
  if (waiting()) {
    // Short and big: what the game is, the level and what is new in it, and how to start.
    const ladder = cockpitLevel(level());
    get('overlay-title').textContent = director.mode === 'connecting' ? '…' : t('tv.title.cockpit');
    get('overlay-message').textContent = planned(director.session)
      ? `${t('tv.cockpit.goal')}\n\n${t('tv.waiting.pressStart')}`
      : `${t('tv.cockpit.goal')}\n\n${t('tv.cockpit.level', { level: level(), name: ladder.name[getLanguage()] })}\n${ladder.news[getLanguage()]}\n\n${t('tv.waiting.pressStart')}`;
  } else if (world.flight === 'crashed') {
    const engine = world.wreck === 'engine';
    get('overlay-title').textContent = t(engine ? 'tv.cockpit.exploded' : 'tv.cockpit.crashed');
    const retry = planned(director.session) ? '' : `\n${t('tv.cockpit.tryAgain', { level: flownLevel })}`;
    get('overlay-message').textContent = `${t(engine ? 'tv.cockpit.explodedMessage' : 'tv.cockpit.crashedMessage', { rings: world.collected, best })}${retry}\n\n${t('tv.cockpit.again')}`;
  } else if (world.flight === 'docked' && partying) {
    get('overlay-title').textContent = t('tv.cockpit.party');
    get('overlay-message').textContent = `${t('tv.cockpit.partyMessage', { rings: world.collected })}\n\n${t('tv.cockpit.again')}`;
  } else if (world.flight === 'docked') {
    get('overlay-title').textContent = t('tv.cockpit.won');
    const next = opened ? `\n${t('tv.cockpit.levelUp', { level: flownLevel + 1, name: cockpitLevel(flownLevel + 1).name[getLanguage()] })}` : '';
    get('overlay-message').textContent = `${t(beatBest ? 'tv.cockpit.newBest' : 'tv.cockpit.wonMessage', { rings: world.collected, best })}${next}\n\n${t('tv.cockpit.again')}`;
  } else {
    get('overlay-title').textContent = 'Ⅱ';
    get('overlay-message').textContent = t('tv.cockpit.paused');
  }
  get('connect').textContent = t('tv.connect');
  get('connect').hidden = !pads.available || pads.pads.length > 0;
}

function updateDiagnostics() {
  if (get('diagnostics').hidden) return;
  const pilot = pilotPad();
  const lines = pads.pads.map((pad, i) => {
    const s = pad.state;
    const seat = pads.pads.length > 1 ? `${SEATS[i] ?? 'extra'} seat` : 'only controller';
    if (!s) return `${i + 1}. ${pad.name} (${pad.transport}, ${seat}): no reports yet`;
    return `${i + 1}. ${pad.name} (${pad.transport}, ${seat}${pad === pilot ? ', flying' : ''}) battery ${s.battery.percent}%  stick ${s.left.x.toFixed(2)} ${s.left.y.toFixed(2)}`;
  });
  const engine = world.fault ? `${world.fault.colour} ${world.fault.kind}` : 'running smoothly';
  get('pad-data').textContent = [`Pilot: ${pilotSeat()} seat. Engine: ${engine}. Dial ${world.dial.toFixed(2)}. Malfunction ${world.malfunction}.`, '',
    !pads.available ? 'WebHID is not available in this browser.' : lines.join('\n') || 'No DualSense connected over USB.'].join('\n');
}

function frame(time: number) {
  const elapsed = lastTime ? Math.min((time - lastTime) / 1000, 0.1) : 0;
  lastTime = time;
  // Read every frame: the craft stands still while waiting, so the flight steps below do not run.
  // The options button (☰) pauses a flight and carries on; on the start and end screens it starts one, like ✕.
  const options = pads.pads.some(each => each.state?.buttons.options);
  const optionsPressed = options && !optionsHeld;
  optionsHeld = options;
  if (optionsPressed && !waiting() && world.flight === 'flying') world = pauseWorld(world, !world.paused);
  else if (canStart(time) && (optionsPressed || pads.pads.some(each => each.state?.buttons.cross))) startFromTv();
  const still = waiting() || world.paused || world.flight !== 'flying';
  accumulator = still ? 0 : Math.min(accumulator + elapsed, DT * 12);
  // Repairs made while the craft is not flying do not count.
  if (still) { actions = []; horn = false; listenWhileMuteHeld(); }
  while (accumulator >= DT) {
    world = stepWorld(world, gatherInputs(), direction());
    for (const event of world.events) {
      sound.play(event);
      narrate(event);
      lastRepair = noteRepair(lastRepair, event);
      tellStoryteller(event);
      if (event.kind === 'horn') hornUntil = time + 900;
      if (event.kind === 'landed' || event.kind === 'crash') endedAt = time;
      if (event.kind === 'landed' && !planned(director.session) && flownLevel < MAX_LEVEL && !opened) {
        opened = true;
        director.send({ type: 'cockpit-level', level: flownLevel + 1 });
        narrator.say('cockpit-level-up');
      }
      // Docking on the last level finishes the ladder: a party.
      if (event.kind === 'landed' && !planned(director.session) && flownLevel === MAX_LEVEL) {
        partying = true;
        sound.party();
        narrator.say('cockpit-party');
      }
      if ((event.kind === 'landed' || event.kind === 'crash') && world.collected > best) { best = world.collected; beatBest = true; saveBest(best); }
    }
    feedback(time);
    accumulator -= DT;
  }
  feedback(time);
  const seat = SEATS.indexOf(pilotSeat());
  render(ctx, world, { pilotName: names[seat] || `${pilotSeat()} seat`, hornUntil, now: time, best, sky: director.session?.world.palette.sky ?? '#141a33', mission: { job: missionText(world.fault), step: missionStep(world.fault, director.kit, director.session?.world.words.cockpit.repairer ?? 'Engineer') }, notice: time < swapUntil ? t('tv.cockpit.swap') : null,
    level: planned(director.session) ? null : level(),
    camera: picture === 'live' || picture === 'dropped' ? { video: cameraVideo, label: director.session?.world.words.cockpit.repairer ?? 'Engineer' } : null,
  }, view3d ? 'behind' : 'painted');
  // The picture is shown only while a camera job is open; when the job ends, the phone is told to stop.
  if (receiver.connection && (!cameraJob() || world.flight !== 'flying')) receiver.hangUp();
  look.draw(ctx, director.session?.look, time);
  view3d?.draw(world, director.session?.world.palette.sky ?? '#141a33');
  shareView(time);
  updateOverlay();
  updateDiagnostics();
  report(time);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.addEventListener('pagehide', () => { for (const pad of pads.pads) pad.set(QUIET_OUTPUT); });
