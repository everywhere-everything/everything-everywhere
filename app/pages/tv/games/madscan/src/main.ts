// Madscan on the TV (docs/game-modes/madscan.md): the searcher's phone camera, live, with the virtual eggs drawn on
// the printed cards it can see. Only the TV knows where the eggs are; the phone only sends its picture, which is shown
// and never recorded (decision 91). The cards are read here, from the picture (decision 92).
import { DirectorLink } from '#shared/director-link.ts';
import { PreflightShow } from '#shared/preflight-show.ts';
import { t, type MessageKey } from '#shared/i18n.ts';
import { createCardReader } from '#shared/anchor-cards.ts';
import { centre, side, type SeenCard } from '#shared/card-geometry.ts';
import { freshMadscan, grabTarget, type MadscanDirection } from '#shared/madscan.ts';
import { PictureReceiver, type PictureState } from '#shared/picture-receiver.ts';
import type { Session } from '#shared/protocol.ts';
import { drawEgg, drawEggOnCard, drawSparkle } from './eggs.ts';
import { clock, ending, newlyFound, type Ending } from './round.ts';

const DEFAULT_SECONDS = 300;
// Cards are read ten times a second, from the picture made at most this wide; a read older than this is not trusted.
const READ_EVERY_MS = 100;
const READ_WIDTH = 640;
const FRESH_READ_MS = 400;
// The eggs layer is drawn finer than the picture is read.
const LAYER_SCALE = 2;
const FLASH_MS = 1800;
const SPARKLE_MS = 900;

const get = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const video = get<HTMLVideoElement>('live');
const layer = get<HTMLCanvasElement>('eggs-layer');
const layerContext = layer.getContext('2d')!;
const still = document.createElement('canvas');
const stillContext = still.getContext('2d', { willReadFrequently: true })!;
const readCards = createCardReader();

const director = new DirectorLink('madscan');
new PreflightShow(director);
let picture: PictureState = 'waiting';
const receiver = new PictureReceiver(video, signal => director.send({ type: 'madscan-signal', signal }), state => { picture = state; });
director.onMessage = message => { if (message.type === 'madscan-signal') receiver.signal(message.signal); };

let round: number | undefined;
let startedAt = 0;
let startRequested = false;
let result: { ending: Ending; found: number; total: number; seconds: number } | undefined;
let grabsSeen = 0;
let swapsSeen: number | undefined;
let foundBefore: number[] = [];
let seen: SeenCard[] = [];
let seenAt = 0;
let lastRead = 0;
let flashUntil = 0;
const sparkles: { x: number; y: number; size: number; at: number }[] = [];
let lastReport = 0;
let framesSinceReport = 0;

const madscan = (): MadscanDirection => director.session?.madscan ?? freshMadscan();
const playing = () => director.session?.phase === 'playing';
function roundSeconds(): number {
  const plan = director.session?.plan;
  const value = plan?.game === 'madscan' ? plan.parameters.seconds : undefined;
  return typeof value === 'number' ? value : DEFAULT_SECONDS;
}
const elapsed = () => (performance.now() - startedAt) / 1000;
const freshSeen = () => (performance.now() - seenAt <= FRESH_READ_MS ? seen : []);

director.onSession = (session: Session) => {
  // The picture is only ever shown during a round, and only while a parent allows it.
  if ((session.phase !== 'playing' || session.madscan.camera !== 'allowed') && receiver.connection) receiver.hangUp('quiet');
  if (session.phase !== 'playing') startRequested = false;
  if (session.phase === 'playing' && session.round !== round) {
    round = session.round;
    startedAt = performance.now();
    result = undefined;
    startRequested = false;
    grabsSeen = session.madscan.grabs;
    foundBefore = session.madscan.found;
  }
  if (swapsSeen !== undefined && session.madscan.swaps > swapsSeen) flash(t('tv.madscan.swap'));
  swapsSeen = session.madscan.swaps;
  if (session.phase === 'playing') {
    if (session.madscan.grabs > grabsSeen) {
      grabsSeen = session.madscan.grabs;
      grab(session.madscan);
    }
    for (const card of newlyFound(foundBefore, session.madscan.found)) found(card, session.madscan);
  }
  foundBefore = session.madscan.found;
  showSide(session.madscan);
  if (session.phase === 'playing' && !result) {
    const ended = ending(session.madscan, elapsed(), roundSeconds());
    if (ended) end(ended);
  }
};
director.connect();

// The searcher pressed "Grab!": an egg near the middle of the picture, close enough, is caught. A miss changes nothing.
function grab(state: MadscanDirection) {
  const card = grabTarget(freshSeen(), still.width, still.height, state);
  director.send({ type: 'madscan-grabbed', outcome: card ? 'found' : 'nothing', card: card ?? null });
  if (!card) {
    flash(t('tv.madscan.nothing'));
    director.event('missed');
  }
}

function found(card: number, state: MadscanDirection) {
  const egg = state.placements.find(placement => placement.card === card)?.egg;
  const where = freshSeen().find(item => item.card === card);
  if (where) sparkles.push({ ...scaled(centre(where)), size: side(where) * LAYER_SCALE, at: performance.now() });
  if (egg) flash(capitalise(t('tv.madscan.gotEgg', { egg: t(`egg.${egg}` as MessageKey) })));
  director.event('found', egg ?? '');
}

function end(ended: Ending) {
  const state = madscan();
  result = { ending: ended, found: state.found.length, total: state.placements.length, seconds: Math.round(elapsed()) };
  director.event(ended, `${result.found} of ${result.total}`);
  receiver.hangUp();
  director.send({ type: 'stop' });
}

function startFromTv() {
  if (startRequested || director.mode !== 'directed') return;
  startRequested = true;
  director.send({ type: 'start' });
}

function flash(text: string) {
  const element = get('flash');
  element.textContent = text;
  element.hidden = false;
  flashUntil = performance.now() + FLASH_MS;
}

const capitalise = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const scaled = ({ x, y }: { x: number; y: number }) => ({ x: x * LAYER_SCALE, y: y * LAYER_SCALE });
const seatName = (seat: 'left' | 'right') => t(seat === 'left' ? 'seat.leftShort' : 'seat.rightShort');

// The list of eggs to find, in card order, each drawn as it looks in the picture.
let listed = '';
function showSide(state: MadscanDirection) {
  get('find-title').textContent = t('tv.madscan.find');
  get('searcher').textContent = t('tv.madscan.searcher', { seat: seatName(state.searcher) });
  get('out-of-bounds').textContent = state.outOfBounds.length ? t('tv.madscan.outOfBounds', { places: state.outOfBounds.join(', ') }) : '';
  const key = JSON.stringify([state.placements, state.found, director.session?.language]);
  if (key === listed) return;
  listed = key;
  get('eggs').replaceChildren(...state.placements.map(({ card, egg }) => {
    const item = document.createElement('li');
    if (state.found.includes(card)) item.className = 'found';
    const picture = document.createElement('canvas');
    picture.width = 44;
    picture.height = 54;
    const ctx = picture.getContext('2d')!;
    ctx.scale(44, 54);
    drawEgg(ctx, egg);
    item.append(picture, capitalise(t(`egg.${egg}` as MessageKey)));
    return item;
  }));
}

function lookForCards(now: number) {
  if (picture !== 'live' && picture !== 'dropped') return;
  if (!video.videoWidth || now - lastRead < READ_EVERY_MS) return;
  lastRead = now;
  const scale = Math.min(1, READ_WIDTH / video.videoWidth);
  const [width, height] = [Math.round(video.videoWidth * scale), Math.round(video.videoHeight * scale)];
  if (still.width !== width || still.height !== height) [still.width, still.height] = [width, height];
  stillContext.drawImage(video, 0, 0, width, height);
  seen = readCards(stillContext.getImageData(0, 0, width, height));
  seenAt = now;
}

function drawLayer(now: number) {
  const [width, height] = [still.width * LAYER_SCALE, still.height * LAYER_SCALE];
  if (layer.width !== width || layer.height !== height) [layer.width, layer.height] = [width, height];
  layerContext.clearRect(0, 0, width, height);
  if (playing() && picture === 'live') {
    const state = madscan();
    for (const card of freshSeen()) {
      const placed = state.placements.find(placement => placement.card === card.card);
      if (placed && !state.found.includes(card.card)) drawEggOnCard(layerContext, placed.egg, card, LAYER_SCALE);
    }
  }
  for (let i = sparkles.length - 1; i >= 0; i--) {
    const progress = (now - sparkles[i].at) / SPARKLE_MS;
    if (progress >= 1) sparkles.splice(i, 1);
    else drawSparkle(layerContext, sparkles[i].x, sparkles[i].y, sparkles[i].size, progress);
  }
}

function showPicture(now: number) {
  const state = madscan();
  const note = !playing() ? ''
    : state.camera !== 'allowed' ? t('tv.madscan.notAllowed')
    : picture === 'live' ? '' : t('tv.madscan.waitingCamera');
  get('picture-note').textContent = note;
  get('live-badge').hidden = !(playing() && picture === 'live');
  get('live-badge').textContent = t('tv.madscan.live');
  get('clock').textContent = playing() && !result ? clock(roundSeconds() - elapsed()) : '';
  if (now > flashUntil) get('flash').hidden = true;
}

function showOverlay() {
  const show = !playing();
  get('overlay').hidden = !show;
  if (!show) return;
  const state = madscan();
  get('overlay-title').textContent = director.mode === 'connecting' ? '…'
    : result?.ending === 'won' ? t('tv.madscan.won') : result?.ending === 'time-up' ? t('tv.madscan.timeUp') : t('tv.title.madscan');
  const lines = result?.ending === 'won' ? [t('tv.madscan.wonMessage', { found: result.found, seconds: result.seconds })]
    : result?.ending === 'time-up' ? [t('tv.madscan.timeUpMessage', { found: result.found, total: result.total })]
    : [t('tv.madscan.goal')];
  if (state.camera !== 'allowed') lines.push(t('tv.madscan.notAllowed'));
  if (!state.placements.length) lines.push(t('tv.madscan.noEggs'));
  if (state.outOfBounds.length) lines.push(t('tv.madscan.outOfBounds', { places: state.outOfBounds.join(', ') }));
  lines.push(t('tv.madscan.pressStart'));
  get('overlay-message').textContent = lines.join('\n\n');
}

window.addEventListener('keydown', event => {
  if (event.repeat) return;
  if (event.code === 'Enter' && !playing()) startFromTv();
  // G grabs, as the searcher's phone does, to try the game without a phone.
  if (event.code === 'KeyG' && playing()) director.send({ type: 'madscan-grab' });
});
get('continue').onclick = () => startFromTv();

function report(time: number) {
  framesSinceReport++;
  if (time - lastReport < 2000) return;
  const fps = lastReport ? Math.round((framesSinceReport * 1000) / (time - lastReport)) : 0;
  lastReport = time;
  framesSinceReport = 0;
  const pixels = (n: number) => Math.round(n * devicePixelRatio);
  const state = madscan();
  director.send({ type: 'tv-status', status: {
    game: 'madscan', state: playing() ? 'playing' : result?.ending === 'won' ? 'won' : result ? 'lost' : 'waiting', players: 0,
    score: `${state.found.length} / ${state.placements.length} eggs${picture === 'live' ? ', live' : ''}`,
    controllers: [], fps, viewport: `${pixels(screen.width)}×${pixels(screen.height)}`, sound: 'on',
  } });
}

function frame(now: number) {
  lookForCards(now);
  drawLayer(now);
  showPicture(now);
  showOverlay();
  if (playing() && !result && elapsed() >= roundSeconds()) end('time-up');
  report(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
