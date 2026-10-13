import { createWorld, stepWorld, pauseWorld, restartWorld, DT, WIDTH, HEIGHT, GOAL, type NetInput } from './world.ts';
import { render } from './render.ts';
import { aimFrom, centredAim, feelingsFor, outputFor, type Aim, type Feeling } from './controls.ts';
import { GardenSound } from './sound.ts';
import { DirectorLink } from '../../../shared/director-link.ts';
import { DualSenses, type DualSense } from '../../../shared/dualsense-hid.ts';
import { PreflightShow } from '../../../shared/preflight-show.ts';
import { QUIET_OUTPUT } from '../../../shared/dualsense.ts';
import { t } from '../../../shared/i18n.ts';
import { Narrator } from '../../../shared/narrator.ts';
import { PushToTalk } from '../../../shared/push-to-talk.ts';
import { showHearing } from '../../../shared/caption.ts';
import { LookLayer } from '../../../shared/look.ts';
import type { FireflyDirection, Session } from '../../../shared/protocol.ts';

const get = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = get<HTMLCanvasElement>('game');
const ctx = canvas.getContext('2d')!;
const sound = new GardenSound();
const pads = new DualSenses();
const director = new DirectorLink('firefly');
const preflight = new PreflightShow(director, () => pads.pads);
const CALM: FireflyDirection = { rain: false, owl: false, only: null, releases: 0 };
const narrator = new Narrator(() => director.session);
const look = new LookLayer();
const talk = new PushToTalk();
talk.onChange = showHearing();
let muteHeld = false;

let world = createWorld(Date.now() >>> 0);
let names: string[] = [];
let round: number | undefined;
let startRequested = false;
let wonAt = 0;
// Catching uses the same button, so a win ignores presses for a moment.
const PLAY_AGAIN_DELAY = 1500;
let accumulator = 0;
let lastTime = 0;
let lastReport = 0;
let framesSinceReport = 0;
const aims = new Map<DualSense, Aim>();
const feelings = new Map<string, Feeling>();
let mouse: { x: number; y: number; down: boolean; clicked: boolean } | undefined;

const direction = (): FireflyDirection => director.session?.firefly ?? CALM;
const waiting = () => director.mode !== 'standalone' && director.session?.phase !== 'playing';

director.onSession = (session: Session) => {
  // The director's levers are announced as they are pulled during a round.
  const before = director.session?.firefly;
  if (before && session.phase === 'playing' && session.round === round) {
    const now = session.firefly;
    if (now.owl !== before.owl) narrator.say(now.owl ? 'firefly-owl-awake' : 'firefly-owl-asleep');
    if (now.rain && !before.rain) narrator.say('firefly-rain');
    if (now.only !== before.only) narrator.say(now.only ? `firefly-only-${now.only}` : 'firefly-any');
  }
  names = session.names;
  if (session.phase === 'waiting') startRequested = false;
  if (session.phase === 'playing' && session.round !== round) {
    round = session.round;
    startRequested = false;
    // A game plan may set how many fireflies fill the jar.
    const goal = session.plan?.game === 'firefly' && typeof session.plan.parameters.goal === 'number' ? session.plan.parameters.goal : GOAL;
    world = restartWorld(world, session.firefly.releases, { goal });
    accumulator = 0;
    sound.start();
    narrator.say('firefly-start');
    look.roundStarted(performance.now());
  }
};
director.onNarrate = url => narrator.play(url);
director.connect();
const startFromTv = () => {
  if (startRequested) return;
  startRequested = true;
  if (director.mode === 'standalone') {
    world = restartWorld(world, 0);
    startRequested = false;
    return;
  }
  director.send({ type: 'start' });
};
const canStart = () => waiting() || (world.won && performance.now() - wonAt > PLAY_AGAIN_DELAY);

void pads.start();
pads.onChange = () => { for (const pad of pads.pads) if (!aims.has(pad)) aims.set(pad, centredAim()); };
get('connect').onclick = () => void pads.request();

// The mouse is a stand-in net for trying the game without a controller.
const toWorld = (event: MouseEvent) => {
  const rect = canvas.getBoundingClientRect();
  const scale = Math.min(rect.width / WIDTH, rect.height / HEIGHT);
  return { x: (event.clientX - rect.left - (rect.width - WIDTH * scale) / 2) / scale, y: (event.clientY - rect.top - (rect.height - HEIGHT * scale) / 2) / scale };
};
canvas.addEventListener('mousemove', event => { mouse = { ...(mouse ?? { down: false, clicked: false }), ...toWorld(event) }; });
canvas.addEventListener('mousedown', event => { mouse = { ...toWorld(event), down: true, clicked: true }; });
canvas.addEventListener('mouseup', () => { if (mouse) mouse.down = false; });

window.addEventListener('keydown', event => {
  if (event.code === 'KeyM') narrator.muted = sound.muted = !sound.muted;
  if (event.code === 'KeyV' && !event.repeat) void talk.start();
  if (event.code === 'Slash' || event.key === '?') toggleDiagnostics();
  if (event.code === 'Enter' && canStart()) startFromTv();
  if ((event.code === 'KeyP' || event.code === 'Escape') && !waiting()) world = pauseWorld(world, !world.paused);
});
window.addEventListener('keyup', event => { if (event.code === 'KeyV') void talk.stop(); });
window.addEventListener('wheel', event => { if (event.ctrlKey) event.preventDefault(); }, { passive: false });
get('diagnostics-toggle').onclick = () => toggleDiagnostics();
get('continue').onclick = () => { if (canStart()) startFromTv(); else world = pauseWorld(world, false); };
function toggleDiagnostics() {
  const panel = get('diagnostics');
  panel.hidden = !panel.hidden;
}

// Player ids start with their number so the world's sorted order matches the numbers on screen.
function gatherInputs(seconds: number): Record<string, NetInput> {
  const inputs: Record<string, NetInput> = {};
  for (const [slot, pad] of pads.pads.slice(0, 4).entries()) {
    if (!pad.state) continue;
    const { aim, input } = aimFrom(aims.get(pad) ?? centredAim(), pad.state, seconds);
    aims.set(pad, aim);
    if ((pad.state.buttons.cross || pad.state.buttons.options) && canStart()) startFromTv();
    inputs[`${slot + 1}:ds`] = input;
  }
  if (mouse) {
    inputs[`${Object.keys(inputs).length + 1}:mouse`] = { x: mouse.x, y: mouse.y, swish: mouse.clicked };
    mouse.clicked = false;
  }
  return inputs;
}

// Holding any controller's mute button records speech for the Pi to recognise.
function listenWhileMuteHeld() {
  const held = pads.pads.some(pad => pad.state?.buttons.mute);
  if (held && !muteHeld) void talk.start();
  if (!held && muteHeld) void talk.stop();
  muteHeld = held;
}

function feedback(now: number) {
  if (preflight.active()) return;
  for (const [slot, pad] of pads.pads.slice(0, 4).entries()) {
    const id = `${slot + 1}:ds`;
    const feeling = feelingsFor(world.events, id, now, feelings.get(id));
    if (feeling) feelings.set(id, feeling); else feelings.delete(id);
    const output = waiting() ? { ...QUIET_OUTPUT, player: slot + 1, lightbar: { r: 40, g: 40, b: 60 } } : outputFor(world, direction(), world.active.indexOf(id), id, now, feeling);
    // The mute light glows steadily while the microphone listens.
    pad.set(talk.state === 'listening' ? { ...output, micLed: 'on' } : output);
  }
}

function report(time: number) {
  framesSinceReport++;
  if (time - lastReport < 2000) return;
  const fps = lastReport ? Math.round((framesSinceReport * 1000) / (time - lastReport)) : 0;
  lastReport = time; framesSinceReport = 0;
  const pixels = (n: number) => Math.round(n * devicePixelRatio);
  director.send({ type: 'tv-status', status: {
    game: 'firefly', state: waiting() ? 'waiting' : world.won ? 'won' : world.paused ? 'paused' : 'playing',
    players: world.active.length, score: `Jar ${world.jar.length} / ${world.settings.goal}`,
    controllers: pads.pads.map(pad => `${pad.name} (${pad.transport}${pad.state ? `, battery ${pad.state.battery.percent}%` : ''})`),
    fps, viewport: `${pixels(screen.width)}×${pixels(screen.height)}`, sound: sound.muted ? 'muted' : 'on',
  } });
}

function updateOverlay() {
  const show = waiting() || world.paused || world.won;
  get('overlay').hidden = !show;
  if (!show) return;
  if (waiting()) {
    get('overlay-title').textContent = director.mode === 'connecting' ? '…' : t('tv.title.firefly');
    get('overlay-message').textContent = t('tv.waiting.pressStart');
    get('continue').setAttribute('aria-label', 'Start');
  } else if (world.won) {
    get('overlay-title').textContent = t('tv.firefly.won');
    get('overlay-message').textContent = t('tv.firefly.wonMessage', { goal: world.settings.goal });
    get('continue').setAttribute('aria-label', t('tv.platformer.playAgain'));
  } else {
    get('overlay-title').textContent = 'Ⅱ';
    get('overlay-message').textContent = '';
    get('continue').setAttribute('aria-label', 'Start');
  }
  get('connect').textContent = t('tv.connect');
  get('connect').hidden = !pads.available || pads.pads.length > 0;
}

function updateDiagnostics() {
  if (get('diagnostics').hidden) return;
  const lines = pads.pads.map((pad, i) => {
    const s = pad.state;
    if (!s) return `${i + 1}. ${pad.name} (${pad.transport}): no reports yet`;
    const f = (n: number) => n.toFixed(1).padStart(7);
    return [
      `${i + 1}. ${pad.name} (${pad.transport}) battery ${s.battery.percent}% ${s.battery.charging}`,
      `   gyro °/s ${f(s.gyro.x)} ${f(s.gyro.y)} ${f(s.gyro.z)}   accel g ${f(s.accel.x)} ${f(s.accel.y)} ${f(s.accel.z)}`,
      `   sticks ${f(s.left.x)} ${f(s.left.y)}   L2 ${s.l2.toFixed(2)} R2 ${s.r2.toFixed(2)}   touches ${s.touches.map(t => `${t.x.toFixed(2)},${t.y.toFixed(2)}`).join(' ') || '-'}`,
      `   pressed ${Object.entries(s.buttons).filter(([, on]) => on).map(([name]) => name).join(' ') || '-'}`,
    ].join('\n');
  });
  get('pad-data').textContent = !pads.available ? 'WebHID is not available in this browser.'
    : lines.join('\n\n') || 'No DualSense connected over USB. Press "Connect PS5 controllers".';
}

function frame(time: number) {
  const elapsed = lastTime ? Math.min((time - lastTime) / 1000, 0.1) : 0;
  lastTime = time;
  const inputs = gatherInputs(elapsed);
  listenWhileMuteHeld();
  accumulator = waiting() || world.paused || world.won ? 0 : Math.min(accumulator + elapsed, DT * 12);
  while (accumulator >= DT) {
    world = stepWorld(world, inputs, direction());
    for (const event of world.events) {
      sound.play(event);
      if (event.kind === 'won') { narrator.say('firefly-full'); wonAt = performance.now(); }
      if (event.kind === 'catch') director.event('catch', `${event.colour}, jar ${world.jar.length} of ${world.settings.goal}`);
      if (event.kind === 'wrong-colour') director.event('wrong-colour', event.colour);
      if (event.kind === 'hoot') director.event('hoot', event.lost ? `lost a ${event.lost} firefly` : '');
      if (event.kind === 'won') director.event('won', 'jar full');
    }
    feedback(time);
    accumulator -= DT;
  }
  feedback(time);
  render(ctx, world, direction(), names);
  look.draw(ctx, director.session?.look, time);
  updateOverlay();
  updateDiagnostics();
  report(time);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.addEventListener('pagehide', () => { for (const pad of pads.pads) pad.set(QUIET_OUTPUT); });
