// The TV's lab page (docs/proposals/lab.md): one experiment at a time, chosen and driven from the director's Dev lab page.
// The TV comes here from any game while the lab is open, and goes back to the chosen game when it closes.
import { DirectorLink } from '#shared/director-link.ts';
import { DualSenses } from '#shared/dualsense-hid.ts';
import { PreflightShow } from '#shared/preflight-show.ts';
import { EXPERIMENTS, EXPERIMENT_TITLES, type LabCue } from '#shared/lab.ts';
import { phraseText } from '#shared/phrases.ts';
import { playTune } from '#shared/tune.ts';
import type { Session } from '#shared/protocol.ts';
import { drawPads, type Colours, type PadCard } from './controllers.ts';

const get = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const pads = new DualSenses();
const link = new DirectorLink('lab');
const preflight = new PreflightShow(link, () => pads.pads);
const canvas = get<HTMLCanvasElement>('pads');
const ctx = canvas.getContext('2d')!;
// A DualSense opened over WebHID also shows up as a gamepad; it is drawn once, with its own features.
const DUALSENSE_GAMEPAD = /dualsense|wireless controller|054c/i;

let colours: Colours = readColours();
// The cue the page found when it opened is old news; only newer ones play.
let heardCue: number | undefined;

function readColours(): Colours {
  const style = getComputedStyle(document.documentElement);
  const value = (name: string, fallback: string) => style.getPropertyValue(name).trim() || fallback;
  return { paper: value('--paper', '#141a33'), ink: value('--ink', '#f4efe1'), accent: value('--accent', '#f2b33d'), font: value('--font', 'sans-serif') };
}

link.onSession = (session: Session) => {
  colours = readColours();
  const lab = session.lab;
  if (!lab) return;
  get('experiment').textContent = EXPERIMENT_TITLES[lab.experiment];
  for (const experiment of EXPERIMENTS) get(experimentSection(experiment)).hidden = experiment !== lab.experiment;
  if (lab.cue && heardCue !== undefined && lab.cue.n > heardCue) play(lab.cue);
  heardCue = lab.cue?.n ?? 0;
};

const experimentSection = (experiment: typeof EXPERIMENTS[number]) => (experiment === 'controllers' ? 'controllers' : 'sound');

function play(cue: LabCue) {
  const { sound } = cue;
  if (sound.kind === 'tune' || sound.kind === 'finale') {
    playTune(sound.kind);
    show(sound.kind === 'tune' ? 'The wake-up tune' : 'The finale', 'Synthesised on the TV');
    return;
  }
  const words = phraseText(sound.language, sound.id) ?? sound.id;
  const voice = sound.engine === 'piper' ? 'Piper on the Pi' : 'ElevenLabs, or Piper when it is not available';
  show(`“${words}”`, `${voice}, ${sound.language === 'nl' ? 'Dutch' : 'English'}`);
  const audio = new Audio(`/voice/phrase/${encodeURIComponent(sound.id)}?language=${sound.language}&engine=${sound.engine}`);
  audio.play().catch(() => show(`“${words}”`, 'No voice answered: check Voice on the setup page'));
}

function show(what: string, how: string) {
  get('sound-what').textContent = what;
  get('sound-how').textContent = how;
}

function gamepads(): PadCard[] {
  const all = navigator.getGamepads?.().filter(pad => pad !== null) ?? [];
  return all
    .filter(pad => !(pads.pads.length && DUALSENSE_GAMEPAD.test(pad.id)))
    .map(pad => ({
      kind: 'gamepad', name: pad.id, axes: pad.axes, buttons: pad.buttons.map(button => button.value),
      rumble: pad.vibrationActuator ? 'yes' : 'no',
    }));
}

// Plain gamepads rumble through the Gamepad API in short pulses, renewed while the Dev lab page asks for it.
let rumbleAt = 0;
function rumbleGamepads(time: number) {
  const output = link.session?.lab?.pad;
  if (!output || time - rumbleAt < 150) return;
  rumbleAt = time;
  const { left, right } = output.rumble;
  if (!left && !right) return;
  for (const pad of navigator.getGamepads?.() ?? []) {
    if (!pad?.vibrationActuator || (pads.pads.length && DUALSENSE_GAMEPAD.test(pad.id))) continue;
    void pad.vibrationActuator.playEffect('dual-rumble', { duration: 200, strongMagnitude: left, weakMagnitude: right }).catch(() => {});
  }
}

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
    controllers: [...pads.pads.map(pad => `${pad.name} (${pad.transport})`), ...gamepads().map(pad => pad.name)],
    fps, viewport: `${pixels(screen.width)}×${pixels(screen.height)}`, sound: 'on',
  } });
}

function frame(time: number) {
  const lab = link.session?.lab;
  if (lab?.experiment === 'controllers') {
    // The preflight lights and rumbles the controllers itself while it runs.
    if (!preflight.active()) for (const pad of pads.pads) pad.set(lab.pad);
    rumbleGamepads(time);
    const rect = canvas.getBoundingClientRect();
    const [width, height] = [Math.round(rect.width * devicePixelRatio), Math.round(rect.height * devicePixelRatio)];
    if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
    const cards: PadCard[] = [
      ...pads.pads.map(pad => ({ kind: 'dualsense' as const, name: pad.name, transport: pad.transport, state: pad.state, output: lab.pad })),
      ...gamepads(),
    ];
    drawPads(ctx, width, height, cards, colours);
    get('no-pads').hidden = cards.length > 0;
    get('connect').hidden = !pads.available || pads.pads.length > 0;
  } else if (!preflight.active()) {
    for (const pad of pads.pads) void pad.quiet();
  }
  report(time);
  requestAnimationFrame(frame);
}

get('connect').addEventListener('click', () => void pads.request());
void pads.start();
link.connect();
requestAnimationFrame(frame);
