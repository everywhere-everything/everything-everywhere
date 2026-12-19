// The TV's lab page (docs/proposals/lab.md): one experiment at a time, chosen and driven from the director's Dev lab
// page. The TV comes here from any game while the lab is open, and goes back to the chosen game when it closes.
import { DirectorLink } from '#shared/director-link.ts';
import { DualSenses } from '#devices/controllers/dualsense-hid.ts';
import { PreflightShow } from '#shared/preflight-show.ts';
import { EXPERIMENT_TITLES, type Experiment as Name } from '#shared/lab.ts';
import type { Session, Status } from '#shared/protocol.ts';
import type { Context, Experiment } from './kit.ts';
import { controllersExperiment, gamepadCards } from '#devices/controllers/lab/pads.ts';
import { soundExperiment } from './sound.ts';
import { screenExperiment } from './screen.ts';
import { visualsExperiment } from './visuals.ts';
import { listeningExperiment } from './listening.ts';
import { keysExperiment } from '#devices/keyboard-mouse/lab/keys.ts';
import { phoneExperiment } from './phone.ts';
import { picoExperiment } from '#devices/pico-panel/lab/pico.ts';
import { deckExperiment } from '#devices/stream-deck/lab/deck.ts';
import { keyboardExperiment } from '#devices/music-keyboard/lab/keyboard.ts';
import { speakerExperiment } from './speaker.ts';
import { webcamExperiment } from '#devices/webcam/lab/webcam.ts';
import { printerExperiment, scannerExperiment } from '#devices/paper/lab/paper.ts';
import { parentExperiment } from './parent.ts';
import { livePictureExperiment } from './live-picture.ts';

const pads = new DualSenses();
const link = new DirectorLink('lab');
const preflight = new PreflightShow(link, () => pads.pads);
let latestStatus: Status | undefined;
const context: Context = {
  link, pads, preflightActive: () => preflight.active(), status: () => latestStatus,
  tell: text => link.send({ type: 'lab-tv-note', text }),
};

const MAKERS: Record<Name, (context: Context) => Experiment> = {
  controllers: controllersExperiment, 'preflight-sound': soundExperiment, screen: screenExperiment, visuals: visualsExperiment,
  listening: listeningExperiment, 'keyboard-mouse': keysExperiment, phone: phoneExperiment, 'pico-panel': picoExperiment,
  'stream-deck': deckExperiment, 'music-keyboard': keyboardExperiment, speaker: speakerExperiment, webcam: webcamExperiment,
  printer: printerExperiment, scanner: scannerExperiment, parent: parentExperiment, 'live-picture': livePictureExperiment,
};
const stage = document.getElementById('stage')!;
const made = new Map<Name, Experiment>();
let showing: Name | undefined;

function open(name: Name): Experiment {
  let experiment = made.get(name);
  if (!experiment) {
    experiment = MAKERS[name](context);
    made.set(name, experiment);
    stage.append(experiment.root);
    if (latestStatus) experiment.status?.(latestStatus);
  }
  return experiment;
}

link.onSession = (session: Session) => {
  const lab = session.lab;
  if (!lab) return;
  if (showing !== lab.experiment) {
    if (showing) { made.get(showing)!.root.hidden = true; made.get(showing)!.leave?.(); }
    showing = lab.experiment;
    document.getElementById('experiment')!.textContent = EXPERIMENT_TITLES[lab.experiment];
  }
  const experiment = open(lab.experiment);
  experiment.root.hidden = false;
  experiment.update?.(lab, session);
};

link.onMessage = message => {
  if (message.type === 'status') {
    latestStatus = message.status;
    if (showing) made.get(showing)?.status?.(message.status);
  }
  if (message.type === 'lab-event' && showing) made.get(showing)?.event?.(message.event, message.at);
};

let lastReport = 0;
let frames = 0;
function report(time: number) {
  frames++;
  if (time - lastReport < 2000) return;
  const fps = lastReport ? Math.round((frames * 1000) / (time - lastReport)) : 0;
  lastReport = time; frames = 0;
  const pixels = (n: number) => Math.round(n * devicePixelRatio);
  link.send({ type: 'tv-status', status: {
    game: link.session?.game ?? 'platformer', state: 'waiting', players: 0, score: 'In the lab',
    controllers: [...pads.pads.map(pad => `${pad.name} (${pad.transport})`), ...gamepadCards(context).map(pad => pad.name)],
    fps, viewport: `${pixels(screen.width)}×${pixels(screen.height)}`, sound: 'on',
  } });
}

function frame(time: number) {
  if (showing) made.get(showing)?.frame?.(time);
  // Experiments that do not use the controllers leave them quiet, unless the preflight is showing its part.
  if (showing !== 'controllers' && showing !== 'listening' && !preflight.active()) for (const pad of pads.pads) void pad.quiet();
  report(time);
  requestAnimationFrame(frame);
}

void pads.start();
link.connect();
requestAnimationFrame(frame);
