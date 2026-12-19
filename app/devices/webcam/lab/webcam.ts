// The webcam: its live picture on the TV and the colour in its middle, read as the phones read colours. The picture
// stays in this page: it is never recorded, kept or sent.
import type { Lab } from '#shared/lab.ts';
import { averageColour, classifyColour } from '../../../pages/phone/src/colour.ts';
import { el, type Context, type Experiment } from '../../../pages/tv/lab/src/kit.ts';

const SAMPLE_MS = 300;

export function webcamExperiment(context: Context): Experiment {
  const root = el('section', 'experiment');
  const video = el('video', 'webcam');
  video.muted = true;
  video.playsInline = true;
  const target = el('span', 'target');
  const seen = el('p', 'how', 'Turn the webcam on from the Dev lab page');
  const swatch = el('span', 'swatch');
  seen.prepend(swatch);
  root.append(video, target, seen);
  const sample = document.createElement('canvas');
  sample.width = sample.height = 24;
  const sampleContext = sample.getContext('2d', { willReadFrequently: true })!;
  let stream: MediaStream | undefined;
  let timer: ReturnType<typeof setInterval> | undefined;
  let wanted: Lab['webcam'] = 'off';

  function say(text: string) {
    seen.lastChild!.textContent = ` ${text}`;
  }

  function look() {
    if (!video.videoWidth) return;
    const size = Math.min(video.videoWidth, video.videoHeight) * 0.3;
    sampleContext.drawImage(video, (video.videoWidth - size) / 2, (video.videoHeight - size) / 2, size, size, 0, 0, sample.width, sample.height);
    const rgb = averageColour(sampleContext.getImageData(0, 0, sample.width, sample.height).data).map(Math.round) as [number, number, number];
    swatch.style.background = `rgb(${rgb.join(', ')})`;
    say(`${video.videoWidth} × ${video.videoHeight} · the middle looks ${classifyColour(...rgb) ?? 'like no part colour'} (rgb ${rgb.join(', ')})`);
  }

  async function start() {
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
      if (wanted === 'off') return stop();
      video.srcObject = stream;
      await video.play();
      timer = setInterval(look, SAMPLE_MS);
      const label = stream.getVideoTracks()[0]?.label;
      if (label) say(label);
      context.tell(`The webcam is on${label ? `: ${label}` : ''}.`);
    } catch {
      say('No webcam answered. Plug one into the Pi; the kiosk needs --setup run again to be allowed the camera.');
      context.tell('No webcam answered: plug one into the Pi, and run the deploy with --setup once so the TV may use it.');
    }
  }

  function stop() {
    clearInterval(timer);
    for (const track of stream?.getTracks() ?? []) track.stop();
    stream = undefined;
    video.srcObject = null;
  }

  return {
    root,
    update(lab: Lab) {
      if (lab.webcam === wanted) return;
      wanted = lab.webcam;
      if (wanted === 'on') void start();
      else { stop(); say('The webcam is off'); context.tell('The webcam is off.'); }
    },
    leave() {
      wanted = 'off';
      stop();
    },
  };
}
