// The TV narrator: plays the Pi's spoken sentences one after another. The game says what happened;
// the server chooses ElevenLabs or Piper. Nothing plays while the director has the narrator off.
import type { Session } from './protocol.ts';

// A backlog of old news is worse than silence, so only this many sentences wait their turn.
const MAX_WAITING = 2;

export class Narrator {
  muted = false;
  private readonly session: () => Session | undefined;
  private waiting: string[] = [];
  private playing = false;

  constructor(session: () => Session | undefined) {
    this.session = session;
  }

  private get enabled(): boolean {
    return !this.muted && this.session()?.voice.narrator !== 'off' && typeof Audio === 'function';
  }

  // A fixed sentence from app/shared/phrases.ts.
  say(id: string): void {
    this.queue(`/voice/phrase/${encodeURIComponent(id)}`);
  }

  // A sentence with a name, spoken by Piper on the Pi only.
  sayText(text: string): void {
    this.queue(`/voice/say?text=${encodeURIComponent(text)}`);
  }

  // A storyteller line, already in the narrator's voice.
  play(url: string): void {
    this.queue(url);
  }

  private queue(url: string): void {
    if (!this.enabled) return;
    this.waiting.push(url);
    if (this.waiting.length > MAX_WAITING) this.waiting.shift();
    void this.next();
  }

  private async next(): Promise<void> {
    if (this.playing) return;
    const url = this.waiting.shift();
    if (!url) return;
    this.playing = true;
    try {
      const audio = new Audio(url);
      await audio.play();
      await new Promise<void>(resolve => { audio.onended = () => resolve(); audio.onerror = () => resolve(); });
    } catch {
      // No voice available or the browser blocked sound: the game carries on silently.
    } finally {
      this.playing = false;
      void this.next();
    }
  }
}
