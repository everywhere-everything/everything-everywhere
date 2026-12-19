// Listening: push-to-talk as the games use it (hold a controller's mute button, or V), or a few seconds started from
// the Dev lab page. The recording goes to the Pi for whisper.cpp and is dropped; what was heard shows here and is
// forgotten when the lab closes.
import { QUIET_OUTPUT } from '#devices/controllers/dualsense.ts';
import { PushToTalk } from '#shared/push-to-talk.ts';
import { Counter, EventLog, el, type Context, type Experiment } from './kit.ts';

const LISTEN_MS = 5000;

export function listeningExperiment(context: Context): Experiment {
  const root = el('section', 'experiment');
  const state = el('p', 'said', 'Hold a controller\'s mute button, or V, and speak');
  const how = el('p', 'how');
  const log = new EventLog(8);
  root.append(state, how, log.root);
  const talk = new PushToTalk();
  const asks = new Counter();
  let muteHeld = false;
  let showing = false;
  let keyHeld = false;
  let startedAt = 0;
  let stopTimer: ReturnType<typeof setTimeout> | undefined;

  talk.onChange = (now, text) => {
    if (now === 'listening') { startedAt = performance.now(); state.textContent = 'Listening…'; context.tell('Listening…'); return; }
    if (now === 'thinking') { state.textContent = 'Working out what was said…'; return; }
    state.textContent = text ? `“${text}”` : 'Nothing heard';
    // The words stay on the TV: what a child said never goes into the activity log.
    const words = (text ?? '').split(/\s+/).filter(Boolean).length;
    context.tell(text ? `Heard ${words} ${words === 1 ? 'word' : 'words'}; they show on the TV.` : 'Heard nothing. Is a controller with a microphone plugged in?');
    if (text) log.add(text);
  };
  how.textContent = talk.available ? `Language: the family's, as set on the setup page` : 'This browser cannot record';

  const onKey = (event: KeyboardEvent) => {
    if (!showing || event.code !== 'KeyV' || event.repeat) return;
    keyHeld = event.type === 'keydown';
    void (keyHeld ? talk.start() : talk.stop());
  };
  addEventListener('keydown', onKey);
  addEventListener('keyup', onKey);

  return {
    root,
    update(lab, session) {
      showing = true;
      how.textContent = `Language: ${session.language === 'nl' ? 'Dutch' : 'English'}, as set on the setup page`;
      if (!asks.isNew(lab.listen)) return;
      void talk.start();
      clearTimeout(stopTimer);
      stopTimer = setTimeout(() => void talk.stop(), LISTEN_MS);
    },
    frame(time) {
      const held = context.pads.pads.some(pad => pad.state?.buttons.mute);
      if (held && !muteHeld) void talk.start();
      if (!held && muteHeld) void talk.stop();
      muteHeld = held;
      if (talk.state === 'listening') how.textContent = `Listening for ${((time - startedAt) / 1000).toFixed(1)} s`;
      if (!context.preflightActive()) for (const pad of context.pads.pads) pad.set(talk.state === 'listening' ? { ...QUIET_OUTPUT, micLed: 'on' } : QUIET_OUTPUT);
    },
    leave() {
      showing = false;
      clearTimeout(stopTimer);
      void talk.stop();
      log.clear();
    },
  };
}
