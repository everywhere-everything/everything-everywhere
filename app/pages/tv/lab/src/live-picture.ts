// The live picture from a phone (decision 91, docs/proposals/madscan.md): the phone sends its camera straight to this
// page over WebRTC, and the Pi only passes on how the two find each other. The picture is shown and never recorded,
// kept or sent on. The Dev lab page can ask for the delay to be timed with a flashing square the phone films.
// Madscan's anchor cards in the picture are outlined with their numbers, to see how far away they can be read.
import type { Lab, PictureSignal } from '#shared/lab.ts';
import { centre, createCardReader, type SeenCard } from '#shared/anchor-cards.ts';
import { Counter, el, readColours, type Context, type Experiment } from './kit.ts';
import { brightness, DelayTimer, type Shade } from './picture-delay.ts';

const FLASHES = 14;
const FLASH_GAP_MS = 700;
const FLASH_JITTER_MS = 400;
const STATS_MS = 1000;
// Cards are read ten times a second, from the picture made at most this wide.
const READ_EVERY_MS = 100;
const READ_WIDTH = 640;
const READ_TIMES_KEPT = 30;

type VideoWithFrames = HTMLVideoElement & { requestVideoFrameCallback?: (callback: (now: number) => void) => number };

export function livePictureExperiment(context: Context): Experiment {
  const root = el('section', 'experiment live-picture');
  const square = el('div', 'flash dark');
  const video = el('video', 'live') as VideoWithFrames;
  video.muted = true;
  video.playsInline = true;
  const facts = el('div', 'facts');
  const state = el('p', 'how', 'Waiting for a phone. On the phone, press "Send my camera to the TV".');
  const numbers = el('p', 'how');
  const timing = el('p', 'how');
  const cardsLine = el('p', 'how');
  facts.append(state, numbers, timing, cardsLine);
  const overlay = el('canvas', 'cards-seen');
  const picture = el('div', 'live-frame');
  picture.append(video, overlay);
  const side = el('div', 'live-side');
  side.append(picture, facts);
  root.append(square, side);

  const sample = document.createElement('canvas');
  sample.width = sample.height = 16;
  const sampleContext = sample.getContext('2d', { willReadFrequently: true })!;
  const asked = new Counter();
  let connection: RTCPeerConnection | undefined;
  let statsTimer: ReturnType<typeof setInterval> | undefined;
  // Candidates that arrive before the offer is set wait their turn.
  let settled: Promise<void> = Promise.resolve();
  let timer: DelayTimer | undefined;
  let flashTimer: ReturnType<typeof setTimeout> | undefined;
  let watching = false;
  const readCards = createCardReader();
  const still = document.createElement('canvas');
  const stillContext = still.getContext('2d', { willReadFrequently: true })!;
  let lastRead = 0;
  const readTimes: number[] = [];

  const send = (signal: PictureSignal) => context.link.send({ type: 'lab-picture-signal', signal });

  function hangUp(say: string) {
    clearInterval(statsTimer);
    connection?.close();
    connection = undefined;
    video.srcObject = null;
    numbers.textContent = '';
    cardsLine.textContent = '';
    overlay.getContext('2d')!.clearRect(0, 0, overlay.width, overlay.height);
    state.textContent = say;
  }

  async function answer(sdp: string) {
    hangUp('A phone is connecting…');
    const made = new RTCPeerConnection({ iceServers: [] });
    connection = made;
    made.onicecandidate = event => send({ kind: 'candidate', candidate: event.candidate?.candidate ?? '', mid: event.candidate?.sdpMid ?? null, line: event.candidate?.sdpMLineIndex ?? null });
    made.ontrack = event => {
      video.srcObject = event.streams[0] ?? new MediaStream([event.track]);
      void video.play();
      watchFrames();
    };
    made.onconnectionstatechange = () => {
      if (connection !== made) return;
      const words: Partial<Record<RTCPeerConnectionState, string>> = {
        connected: 'Live: the TV can see the phone\'s camera.', failed: 'The phone and the TV could not reach each other.', disconnected: 'The phone dropped out.',
      };
      const said = words[made.connectionState];
      if (!said) return;
      state.textContent = said;
      context.tell(said);
      if (made.connectionState === 'failed') hangUp(said);
    };
    await made.setRemoteDescription({ type: 'offer', sdp });
    await made.setLocalDescription(await made.createAnswer());
    send({ kind: 'answer', sdp: made.localDescription!.sdp });
    statsTimer = setInterval(() => void showStats(made), STATS_MS);
  }

  function signal(received: PictureSignal) {
    if (received.kind === 'offer') settled = answer(received.sdp).catch(() => hangUp('The phone\'s offer could not be answered.'));
    else if (received.kind === 'candidate') {
      const made = connection;
      settled = settled.then(() => made?.addIceCandidate(received.candidate ? { candidate: received.candidate, sdpMid: received.mid, sdpMLineIndex: received.line } : null)).catch(() => {});
    } else if (received.kind === 'hang-up') hangUp('The phone stopped sending its camera.');
  }

  async function showStats(made: RTCPeerConnection) {
    const report = await made.getStats();
    let video: Record<string, number | string> | undefined;
    let pair: Record<string, number | string> | undefined;
    const byId = new Map<string, Record<string, number | string>>();
    report.forEach((item: Record<string, number | string>) => {
      byId.set(item.id as string, item);
      if (item.type === 'inbound-rtp' && item.kind === 'video') video = item;
      if (item.type === 'candidate-pair' && item.nominated && item.state === 'succeeded') pair = item;
    });
    if (!video) return;
    const codec = video.codecId ? String(byId.get(video.codecId as string)?.mimeType ?? '').replace('video/', '') : '';
    const buffer = Number(video.jitterBufferEmittedCount) ? Math.round((Number(video.jitterBufferDelay) / Number(video.jitterBufferEmittedCount)) * 1000) : undefined;
    const trip = pair?.currentRoundTripTime !== undefined ? Math.round(Number(pair.currentRoundTripTime) * 1000) : undefined;
    const route = pair ? `${byId.get(pair.localCandidateId as string)?.candidateType ?? '?'} to ${byId.get(pair.remoteCandidateId as string)?.candidateType ?? '?'}` : '';
    numbers.textContent = [
      video.frameWidth ? `${video.frameWidth} × ${video.frameHeight}` : '', video.framesPerSecond ? `${video.framesPerSecond} frames a second` : '',
      codec, buffer !== undefined ? `${buffer} ms waiting to show` : '', trip !== undefined ? `${trip} ms round trip` : '', route,
      `${Number(video.framesDropped ?? 0)} dropped`,
    ].filter(Boolean).join(' · ');
  }

  // Each frame the TV receives is read for its brightness in the middle, which is where the square should be.
  function watchFrames() {
    if (watching) return;
    watching = true;
    const look = (now: number) => {
      if (!video.srcObject) { watching = false; return; }
      if (timer && video.videoWidth) {
        const size = Math.min(video.videoWidth, video.videoHeight) * 0.4;
        sampleContext.drawImage(video, (video.videoWidth - size) / 2, (video.videoHeight - size) / 2, size, size, 0, 0, sample.width, sample.height);
        const delay = timer.sample(brightness(sampleContext.getImageData(0, 0, sample.width, sample.height).data), now);
        if (delay !== undefined) timing.textContent = `Flash ${timer.delays.length}: ${Math.round(delay)} ms`;
      } else if (video.videoWidth && now - lastRead >= READ_EVERY_MS) {
        lastRead = now;
        lookForCards();
      }
      if (video.requestVideoFrameCallback) video.requestVideoFrameCallback(look);
      else requestAnimationFrame(look);
    };
    if (video.requestVideoFrameCallback) video.requestVideoFrameCallback(look);
    else requestAnimationFrame(look);
  }

  function lookForCards() {
    const scale = Math.min(1, READ_WIDTH / video.videoWidth);
    const [width, height] = [Math.round(video.videoWidth * scale), Math.round(video.videoHeight * scale)];
    if (still.width !== width || still.height !== height) [still.width, still.height] = [width, height];
    stillContext.drawImage(video, 0, 0, width, height);
    const started = performance.now();
    const seen = readCards(stillContext.getImageData(0, 0, width, height));
    readTimes.push(performance.now() - started);
    if (readTimes.length > READ_TIMES_KEPT) readTimes.shift();
    outline(seen, width, height);
    const middle = [...readTimes].sort((a, b) => a - b)[Math.floor(readTimes.length / 2)];
    cardsLine.textContent = `${seen.length ? `Madscan cards seen: ${seen.map(card => card.card).sort((a, b) => a - b).join(', ')}` : 'No Madscan card seen'} · read in ${Math.round(middle)} ms at ${width} × ${height}`;
  }

  // The overlay has the picture's size and is fitted the same way, so its outlines sit on the cards.
  function outline(seen: SeenCard[], width: number, height: number) {
    if (overlay.width !== width || overlay.height !== height) [overlay.width, overlay.height] = [width, height];
    const ctx = overlay.getContext('2d')!;
    ctx.clearRect(0, 0, width, height);
    const { accent } = readColours();
    ctx.strokeStyle = ctx.fillStyle = accent;
    ctx.lineWidth = Math.max(2, width / 200);
    ctx.font = `bold ${Math.round(width / 16)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const card of seen) {
      ctx.beginPath();
      card.corners.forEach((corner, i) => (i ? ctx.lineTo(corner.x, corner.y) : ctx.moveTo(corner.x, corner.y)));
      ctx.closePath();
      ctx.stroke();
      // The printed top left, so a turned card shows which way up it is.
      ctx.beginPath();
      ctx.arc(card.corners[0].x, card.corners[0].y, ctx.lineWidth * 2, 0, Math.PI * 2);
      ctx.fill();
      const { x, y } = centre(card);
      ctx.fillText(String(card.card), x, y);
    }
  }

  function timeDelay() {
    if (!connection || !video.srcObject) {
      timing.textContent = 'Nothing to time: no phone is sending its camera.';
      context.tell('Nothing to time: no phone is sending its camera.');
      return;
    }
    clearTimeout(flashTimer);
    const running = new DelayTimer();
    timer = running;
    timing.textContent = 'Timing: point the phone at the flashing square so it fills the picture.';
    let shade: Shade = 'dark';
    let count = 0;
    const next = () => {
      if (timer !== running) return;
      if (count++ >= FLASHES) return finish(running);
      shade = shade === 'dark' ? 'light' : 'dark';
      square.className = `flash ${shade}`;
      // The time of the frame that shows the new shade, as near as the page can tell.
      requestAnimationFrame(at => running.flash(shade, at));
      flashTimer = setTimeout(next, FLASH_GAP_MS + Math.random() * FLASH_JITTER_MS);
    };
    next();
  }

  function finish(running: DelayTimer) {
    square.className = 'flash dark';
    timer = undefined;
    const middle = running.middle();
    const said = middle === undefined
      ? 'No flash was seen: point the phone at the square so it fills the picture, and try again.'
      : `The live picture is about ${Math.round(middle)} ms behind (the middle of ${running.delays.length} flashes, from ${Math.round(Math.min(...running.delays))} to ${Math.round(Math.max(...running.delays))} ms${running.missed ? `, ${running.missed} missed` : ''}).`;
    timing.textContent = said;
    context.tell(said);
  }

  return {
    root,
    update(lab: Lab) {
      if (asked.isNew(lab.pictureDelay)) timeDelay();
    },
    event(event) {
      if (event.source === 'live-picture') signal(event.signal);
    },
    leave() {
      clearTimeout(flashTimer);
      timer = undefined;
      if (connection) send({ kind: 'hang-up' });
      hangUp('Waiting for a phone. On the phone, press "Send my camera to the TV".');
    },
  };
}
