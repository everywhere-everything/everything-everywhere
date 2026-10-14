// The Spotify speaker: what it plays and how loud, and how long Spotify takes to answer a play and to say the
// speaker is playing. Hearing it can take longer still: the speaker buffers before it sounds.
import { EventLog, el, type Experiment } from './kit.ts';

export function speakerExperiment(): Experiment {
  const root = el('section', 'experiment');
  const now = el('p', 'said', 'Nothing playing');
  const device = el('p', 'how');
  const log = new EventLog(8);
  root.append(now, device, log.root);

  return {
    root,
    status(status) {
      const music = status.music;
      const playing = music.playing;
      now.textContent = playing ? `${playing.paused ? 'Paused' : 'Playing'}: ${playing.title}${playing.artist ? ` by ${playing.artist}` : ''}` : 'Nothing playing';
      device.textContent = music.spotify === 'not-set-up' ? 'Spotify is not set up: link it on the setup page'
        : `${music.device ?? 'No speaker found'}${music.volume !== null ? `, volume ${music.volume}%` : ''}${music.error ? ` · ${music.error}` : ''}`;
    },
    event(event) {
      if (event.source !== 'speaker') return;
      const seconds = (event.ms / 1000).toFixed(1);
      if (event.step === 'answered') log.add(`Spotify answered the play after ${seconds} s`);
      if (event.step === 'playing') log.add(`Spotify said the speaker is playing after ${seconds} s`);
      if (event.step === 'gave-up') log.add(`Spotify still did not say it was playing after ${seconds} s`);
      if (event.step === 'not-set-up') log.add('Spotify is not set up');
    },
  };
}
