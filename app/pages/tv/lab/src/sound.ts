// Preflight and sound: the tunes and the narrator's sentences, played here as the Dev lab page asks. The preflight
// itself is drawn over this page by the shared preflight show.
import { phraseText } from '#shared/phrases.ts';
import { playTune } from '#shared/tune.ts';
import type { LabCue } from '#shared/lab.ts';
import { Counter, el, type Context, type Experiment } from './kit.ts';

export function soundExperiment(context: Context): Experiment {
  const root = el('section', 'experiment');
  const what = el('p', 'said', 'Waiting for a sound from the Dev lab page');
  const how = el('p', 'how');
  root.append(what, how);
  const cues = new Counter();
  const show = (words: string, voice: string) => { what.textContent = words; how.textContent = voice; };

  function play(cue: LabCue) {
    const { sound } = cue;
    if (sound.kind === 'tune' || sound.kind === 'finale') {
      playTune(sound.kind);
      context.tell(`Played the ${sound.kind === 'tune' ? 'wake-up tune' : 'finale'}.`);
      return show(sound.kind === 'tune' ? 'The wake-up tune' : 'The finale', 'Synthesised on the TV');
    }
    const words = phraseText(sound.language, sound.id) ?? sound.id;
    const voice = sound.engine === 'piper' ? 'Piper on the Pi' : 'ElevenLabs, or Piper when it is not available';
    show(`“${words}”`, `${voice}, ${sound.language === 'nl' ? 'Dutch' : 'English'}`);
    const audio = new Audio(`/voice/phrase/${encodeURIComponent(sound.id)}?language=${sound.language}&engine=${sound.engine}`);
    audio.addEventListener('ended', () => context.tell(`Spoke “${words}”.`));
    audio.play().catch(() => {
      show(`“${words}”`, 'No voice answered: check Voice on the setup page');
      context.tell(`Could not speak “${words}”: no voice answered. Check Voice on the setup page.`);
    });
  }

  return {
    root,
    update(lab) {
      if (cues.isNew(lab.cue?.n ?? 0) && lab.cue) play(lab.cue);
    },
  };
}
