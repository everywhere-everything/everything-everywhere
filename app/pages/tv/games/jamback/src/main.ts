import { SongEngine, useSongContext } from './engine.ts';
import { createView, render, stepView, HEIGHT, WIDTH } from './render.ts';
import { keyCommand } from './controls.ts';
import { DirectorLink } from '#shared/director-link.ts';
import { PreflightShow } from '#shared/preflight-show.ts';
import { LookLayer } from '#shared/look.ts';
import { t } from '#shared/i18n.ts';
import { bringThing, clearThing, freshJamback, sameRow, setRow, setSlot } from '#shared/jamback.ts';
import { THING_SLOTS } from '#shared/protocol.ts';
import type { Command, JambackDirection, Session } from '#shared/protocol.ts';

const get = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = get<HTMLCanvasElement>('game');
canvas.width = WIDTH;
canvas.height = HEIGHT;
const ctx = canvas.getContext('2d')!;
useSongContext();
const engine = new SongEngine();
const director = new DirectorLink('jamback');
new PreflightShow(director);
const look = new LookLayer();
const motion = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'reduced' : 'full';

// Without a session server (a static preview) the TV keeps the band itself.
let local: JambackDirection = freshJamback();
let localPlaying = false;
let round: number | undefined;
let startRequested = false;
let view = createView();
let heardUntil = 0;
let lastTime = 0;
let lastReport = 0;
let framesSinceReport = 0;

const box = (): JambackDirection => director.mode === 'standalone' ? local : director.session?.jamback ?? local;
const playing = () => director.mode === 'standalone' ? localPlaying : director.session?.phase === 'playing';

director.onSession = (session: Session) => {
  const before = director.session?.jamback;
  if (session.phase !== 'playing') {
    startRequested = false;
    if (engine.running) engine.stop();
    return;
  }
  if (session.round !== round) {
    round = session.round;
    startRequested = false;
    void engine.start(session.jamback, session.round * 7919 + (Date.now() % 1000));
    look.roundStarted(performance.now());
    return;
  }
  changed(before, session.jamback);
};
director.connect();

// What the room changed: the engine hears it from the next bar, a new thing plays at once, and the storyteller is told.
function changed(before: JambackDirection | undefined, after: JambackDirection) {
  engine.update(after);
  if (!before) return;
  if (after.arrivals > before.arrivals) {
    const slot = THING_SLOTS.find(item => after.things[item] !== null && !sameRow(after.things[item], before.things[item]));
    const row = slot ? after.things[slot] : null;
    // A single thing plays at once; a row is heard from the next bar, in time.
    if (row?.length === 1 && row[0] !== 'rest') engine.preview(row[0]);
    if (row) director.event('thing', row.join(' '));
  }
  if (after.colour !== before.colour) director.event('colour', after.colour);
}

function startFromTv() {
  if (director.mode === 'standalone') {
    local = freshJamback();
    localPlaying = true;
    void engine.start(local, Date.now() >>> 0);
    return;
  }
  if (startRequested) return;
  startRequested = true;
  director.send({ type: 'start' });
}

// The TV's own keys send the same commands as the director, or change the local band in a preview.
function apply(command: Command) {
  if (director.mode !== 'standalone') { director.send(command); return; }
  const before = local;
  if (command.type === 'jamback-colour') local = { ...local, colour: command.colour };
  if (command.type === 'jamback-part') local = { ...local, part: command.part };
  if (command.type === 'jamback-slot') local = setSlot(local, command.slot, command.state);
  if (command.type === 'jamback-thing') local = bringThing(local, command.sound);
  if (command.type === 'jamback-row') local = setRow(local, command.slot, command.steps);
  if (command.type === 'jamback-clear') local = clearThing(local, command.slot);
  changed(before, local);
}

window.addEventListener('keydown', event => {
  if (event.repeat) return;
  if (event.code === 'KeyM') engine.setMuted(!engine.muted);
  if (event.code === 'Slash' || event.key === '?') get('diagnostics').hidden = !get('diagnostics').hidden;
  if (event.code === 'Enter' && !playing()) startFromTv();
  if (!playing()) return;
  const command = keyCommand(event.code, box());
  if (command) apply(command);
});
get('continue').onclick = () => startFromTv();

function report(time: number) {
  framesSinceReport++;
  if (time - lastReport < 2000) return;
  const fps = lastReport ? Math.round((framesSinceReport * 1000) / (time - lastReport)) : 0;
  lastReport = time; framesSinceReport = 0;
  const pixels = (n: number) => Math.round(n * devicePixelRatio);
  const band = box();
  director.send({ type: 'tv-status', status: {
    game: 'jamback', state: playing() ? 'playing' : 'waiting', players: 0,
    score: `${band.colour}, ${band.part}, ${Object.values(band.slots).filter(state => state === 'on').length} playing`,
    controllers: [], fps, viewport: `${pixels(screen.width)}×${pixels(screen.height)}`, sound: engine.muted ? 'muted' : 'on',
  } });
}

function updateOverlay() {
  const show = !playing();
  get('overlay').hidden = !show;
  if (!show) return;
  get('overlay-title').textContent = director.mode === 'connecting' ? '…' : t('tv.title.jamback');
  get('overlay-message').textContent = `${t('tv.jamback.goal')}\n\n${t('tv.waiting.pressStart')}`;
}

function frame(time: number) {
  const seconds = lastTime ? Math.min((time - lastTime) / 1000, 0.1) : 0;
  lastTime = time;
  // The notes that sounded since the last frame light the band.
  const now = engine.now();
  const fresh = engine.played.filter(hit => hit.at > heardUntil && hit.at <= now);
  heardUntil = Math.max(heardUntil, now);
  const position = engine.position();
  view = stepView(view, position?.colour ?? box().colour, fresh, seconds, motion);
  render(ctx, view, box(), position, playing() ? 'playing' : 'waiting');
  look.draw(ctx, director.session?.look, time);
  updateOverlay();
  report(time);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
