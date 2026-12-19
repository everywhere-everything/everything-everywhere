import { PadTracker, testRumble } from './input.js';
import type { RawPad, PadSnapshot } from './input.js';
import { createWorld, stepWorld, pauseWorld, restartWorld, nextLevel, LEVELS, DT } from './world.js';
import type { Controls } from './world.js';
import { render } from './render.js';
import { cues, SoundBoard } from './sound.js';
import { DirectorLink } from '#shared/director-link.ts';
import type { Session } from '#shared/protocol.ts';
import { Narrator } from '#shared/narrator.ts';
import { LookLayer } from '#shared/look.ts';
import { t } from '#shared/i18n.ts';
import type { MessageKey } from '#shared/i18n.ts';
import { PreflightShow } from '#shared/preflight-show.ts';

const get = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = get<HTMLCanvasElement>('game');
const ctx = canvas.getContext('2d');
if (!ctx) throw new Error('A 2D canvas is required.');
const tracker = new PadTracker();
const sound = new SoundBoard();
void sound.load();
const keys = new Set<string>();
let world = createWorld();
let snapshots: PadSnapshot[] = [];
let rawPads: (RawPad | null)[] = [];
let previousIndexes = new Set<number>();
let accumulator = 0;
let lastTime = 0;
let lastDiagnostics = 0;
let lastReport = 0;
let framesSinceReport = 0;
let reason: MessageKey = 'tv.platformer.ready';
let names: string[] = [];
let round: number | undefined;
const director = new DirectorLink('platformer');
// The platformer reads controllers through the Gamepad API, so the preflight only rumbles them.
new PreflightShow(director);
// The platformer has the family's own voice takes; the narrator here only speaks for the storyteller.
const narrator = new Narrator(() => director.session);
director.onNarrate = url => narrator.play(url);
const look = new LookLayer();
let startRequested = false;
let wonAt = 0;
const WIN_PAUSE_MS = 1200;
// The level the director chose; a round starts on it, and choosing another during a round restarts on that one.
let pickedLevel = 0;
director.onSession = (session: Session) => {
  names = session.names;
  if (session.phase === 'waiting') startRequested = false;
  const picked = Math.min(LEVELS.length, Math.max(1, session.platformerLevel ?? 1)) - 1;
  if (session.phase === 'playing' && session.round !== round) { round = session.round; restart(picked); setPaused(false); look.roundStarted(performance.now()); }
  else if (session.phase === 'playing' && picked !== pickedLevel) restart(picked);
  pickedLevel = picked;
};
director.connect();
// The TV waits on a title screen until the director starts play, unless no session server is running.
const waiting = () => director.mode !== 'standalone' && director.session?.phase !== 'playing';
// A flat laptop battery must not block play: the TV can start the round itself.
// Held buttons repeat every frame; ask once per waiting screen, or each request would start another round.
const startFromTv = () => {
  if (startRequested) return;
  startRequested = true;
  director.send({ type: 'start' });
};
let apiStatus = typeof navigator.getGamepads === 'function'
  ? 'Gamepad API available. Hardware compatibility is pending a real USB test.'
  : 'Gamepad API unavailable. Keyboard fallback is active.';

function setPaused(value: boolean, message: MessageKey = 'tv.platformer.ready') {
  world = pauseWorld(world, value); reason = message; accumulator = 0; keys.clear();
}
// A restart plays the same level again; a new round starts at the first level, and a finished level leads to the next.
function restart(level = world.level) { world = restartWorld({ ...world, level }); accumulator = 0; keys.clear(); }
const starTotal = () => LEVELS[world.level].stars.length;
get('pause').onclick = () => setPaused(!world.paused);
get('restart').onclick = () => restart();
get('continue').onclick = () => { if (waiting()) startFromTv(); else if (world.won) restart(nextLevel(world).level); else setPaused(false); canvas.focus(); };
get('fullscreen').onclick = async () => {
  try { await document.querySelector<HTMLElement>('.stage')?.requestFullscreen(); }
  catch { get('api-status').textContent = 'Full screen is unavailable. The game can still run in this window.'; }
};
window.addEventListener('keydown', event => {
  if (event.code === 'Slash' || event.key === '?') get('diagnostics').hidden = !get('diagnostics').hidden;
});
get('rumble').onclick = async () => {
  const first = rawPads.find(p => p?.connected) ?? undefined;
  get('rumble-result').textContent = await testRumble(first);
};
const watched = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyA', 'KeyD', 'KeyW', 'Space', 'ShiftLeft', 'ShiftRight', 'KeyP', 'KeyR', 'KeyM', 'Escape', 'Enter']);
window.addEventListener('keydown', event => {
  if (!watched.has(event.code)) return;
  if (event.target instanceof HTMLButtonElement && ['Space', 'Enter'].includes(event.code)) return;
  event.preventDefault();
  if (!event.repeat) {
    if (waiting()) { if (['Enter', 'KeyP', 'Escape'].includes(event.code)) startFromTv(); }
    else if (event.code === 'KeyP' || event.code === 'Escape') setPaused(!world.paused);
    if (event.code === 'KeyR' && !waiting()) restart();
    if (event.code === 'KeyM') narrator.muted = sound.muted = !sound.muted;
    if (event.code === 'Enter' && world.paused && !waiting()) setPaused(false);
    if (event.code === 'Enter' && world.won && !waiting()) restart(nextLevel(world).level);
  }
  keys.add(event.code);
});
window.addEventListener('keyup', event => keys.delete(event.code));
// DualSense touchpads register as laptop touchpads; a pinch must not zoom the TV.
window.addEventListener('wheel', event => { if (event.ctrlKey) event.preventDefault(); }, { passive: false });
window.addEventListener('blur', () => { setPaused(true, 'tv.platformer.blur'); tracker.clear(); });
document.addEventListener('visibilitychange', () => {
  lastTime = 0; accumulator = 0;
  if (document.hidden) { setPaused(true, 'tv.platformer.away'); tracker.clear(); }
});

function poll() {
  try { rawPads = typeof navigator.getGamepads === 'function' ? Array.from(navigator.getGamepads()) : []; }
  catch { rawPads = []; apiStatus = 'Gamepad access is blocked. Open the page at http://localhost:8080 on the machine with the USB cable.'; }
  snapshots = tracker.update(rawPads);
  const present = new Set(snapshots.filter(p => p.playable).slice(0, 4).map(p => p.index));
  if ([...previousIndexes].some(index => !present.has(index))) setPaused(true, 'tv.platformer.disconnected');
  previousIndexes = present;
  if (waiting()) { if (snapshots.some(p => p.pausePressed || p.buttons.cross.pressed)) startFromTv(); return; }
  // A finished level leads to the next on a new press of ✕ or Options, after a pause so a jump pressed at the flag does not skip it.
  if (world.won) {
    if (performance.now() - wonAt > WIN_PAUSE_MS && snapshots.some(p => p.pausePressed || p.crossPressed)) restart(nextLevel(world).level);
    return;
  }
  if (snapshots.some(p => p.pausePressed)) setPaused(!world.paused);
}

// Two people can share one keyboard. Each half joins as the next player the first time it is pressed.
type KeyGroup = 'wasd' | 'arrows';
const KEY_GROUPS: Record<KeyGroup, { left: string; right: string; jump: string[]; run: string }> = {
  wasd: { left: 'KeyA', right: 'KeyD', jump: ['KeyW', 'Space'], run: 'ShiftLeft' },
  arrows: { left: 'ArrowLeft', right: 'ArrowRight', jump: ['ArrowUp'], run: 'ShiftRight' },
};
const joinedGroups: KeyGroup[] = [];

// Ids start with the player number so the world's sorted order matches the numbers on screen.
function controls(): Record<string, Controls> {
  const inputs: Record<string, Controls> = {};
  const playable = snapshots.filter(p => p.playable).slice(0, 4);
  for (const [slot, pad] of playable.entries()) {
    const b = pad.buttons;
    inputs[`${slot + 1}:pad${pad.index}`] = {
      move: b.left.pressed || b.right.pressed ? Number(b.right.pressed) - Number(b.left.pressed) : pad.leftStick.x,
      jump: b.cross.pressed, run: b.r2.value > 0.25 || b.square.pressed,
    };
  }
  for (const [group, k] of Object.entries(KEY_GROUPS) as [KeyGroup, typeof KEY_GROUPS[KeyGroup]][]) {
    const pressed = [k.left, k.right, ...k.jump].some(code => keys.has(code));
    if (pressed && !joinedGroups.includes(group)) joinedGroups.push(group);
  }
  for (const [order, group] of joinedGroups.entries()) {
    const slot = playable.length + order;
    if (slot >= 4) break;
    const k = KEY_GROUPS[group];
    inputs[`${slot + 1}:${group}`] = {
      move: Number(keys.has(k.right)) - Number(keys.has(k.left)),
      jump: k.jump.some(code => keys.has(code)), run: keys.has(k.run),
    };
  }
  return inputs;
}

function updateUI(time: number) {
  const pads = snapshots.filter(p => p.playable).length;
  const count = world.active.length;
  get('players').textContent = count ? `${count} × □${pads ? '' : ' · USB: ✕'}` : '□ ? · USB: ✕';
  get('stars').textContent = `◇ ${world.collected.length} / ${starTotal()}`;
  get('pause').textContent = world.paused ? t('tv.platformer.resume') : t('tv.platformer.pause');
  get('overlay').hidden = !world.paused && !world.won && !waiting();
  if (waiting()) {
    get('overlay-kicker').textContent = '';
    get('overlay-title').textContent = director.mode === 'connecting' ? '…' : t('tv.platformer.waiting');
    get('overlay-title').classList.remove('mark');
    get('overlay-message').textContent = `${t('tv.platformer.goal')}\n\n${t('tv.platformer.pressX')}`;
    get('continue').textContent = '▶';
    get('continue').setAttribute('aria-label', t('tv.platformer.continue'));
  } else if (world.paused || world.won) {
    get('overlay-kicker').textContent = '';
    get('overlay-title').textContent = world.won ? '✓' : 'Ⅱ';
    get('overlay-title').classList.add('mark');
    get('overlay-message').textContent = world.won ? `◇ ${world.collected.length} / ${starTotal()}` : t(reason);
    // After the last level the button starts again from the first.
    const again = world.won && world.level === LEVELS.length - 1;
    get('continue').textContent = again ? '↻' : '▶';
    get('continue').setAttribute('aria-label', again ? t('tv.platformer.playAgain') : t('tv.platformer.continue'));
  }
  if (!get('diagnostics').hidden && time - lastDiagnostics > 150) {
    lastDiagnostics = time;
    get('api-status').textContent = `${apiStatus} Secure context: ${window.isSecureContext}.`;
    get('controller-data').textContent = snapshots.length ? JSON.stringify(snapshots, null, 2) : 'No controllers exposed yet. Check the USB data cable, focus this window, then press ✕.';
  }
}

// Tells the director what the TV is doing, every two seconds.
function report(time: number) {
  framesSinceReport++;
  if (time - lastReport < 2000) return;
  const fps = lastReport ? Math.round((framesSinceReport * 1000) / (time - lastReport)) : 0;
  lastReport = time; framesSinceReport = 0;
  const state = waiting() ? 'waiting' : world.won ? 'won' : world.paused ? 'paused' : 'playing';
  const pixels = (n: number) => Math.round(n * devicePixelRatio);
  director.send({ type: 'tv-status', status: {
    game: 'platformer', state, players: world.active.length, score: `◇ ${world.collected.length} / ${starTotal()}`,
    controllers: snapshots.map(pad => pad.id), fps,
    viewport: `${pixels(screen.width)}×${pixels(screen.height)}`, sound: sound.muted ? 'muted' : 'on',
  } });
}

function frame(time: number) {
  poll();
  const elapsed = lastTime ? Math.min((time - lastTime) / 1000, 0.1) : 0;
  lastTime = time;
  accumulator = world.paused || world.won || waiting() ? 0 : Math.min(accumulator + elapsed, DT * 12);
  const input = controls();
  while (accumulator >= DT) {
    const before = world;
    world = stepWorld(world, input);
    for (const cue of cues(before, world)) {
      sound.play(cue);
      if (cue === 'diamond') director.event('diamond', `${world.collected.length} collected`);
      if (cue === 'fall' || cue === 'bump') director.event('fall');
      if (cue === 'win') { wonAt = performance.now(); director.event('won', 'everyone reached the flag'); }
    }
    accumulator -= DT;
  }
  render(ctx!, world, names);
  look.draw(ctx!, director.session?.look, time);
  updateUI(time);
  report(time);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
