// The narrator's voice: fixed sentences from ElevenLabs (cached on the Pi, so each is fetched once) or
// from Piper on the Pi, and sentences with names from Piper only, never written to disk.
import { createHash } from 'node:crypto';
import { spawn } from 'node:child_process';
import { access, mkdir, mkdtemp, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { PHRASES } from '../../shared/phrases.ts';
import type { EngineState, VoiceEngine } from '../../shared/protocol.ts';

export type Audio = { body: Buffer; type: 'audio/mpeg' | 'audio/wav' };
export type ElevenLabs = { apiKey: string; voiceId: string; model: string };
export type SpeechOptions = {
  cacheDir: string;
  piper?: { bin: string; voice: string };
  // Read on every use, so a key saved in the director's setup page takes effect straight away.
  elevenlabs?: () => ElevenLabs | undefined;
  fetch?: typeof fetch;
  // Turns text into a WAV file at `out`; replaced in tests.
  runPiper?: (text: string, out: string) => Promise<void>;
};
export type Speech = {
  phrase: (id: string, engine: VoiceEngine) => Promise<Audio | undefined>;
  say: (text: string) => Promise<Audio | undefined>;
  // A storyteller line: ElevenLabs when chosen and the line holds none of `names`, otherwise Piper.
  line: (text: string, engine: VoiceEngine, names: string[]) => Promise<Audio | undefined>;
  warm: (engine: VoiceEngine) => Promise<void>;
  status: () => { piper: EngineState; elevenlabs: EngineState };
};

// After a cloud failure, try again only after this long; Piper speaks meanwhile.
const RETRY_AFTER_MS = 5 * 60 * 1000;
export const MAX_SAY_LENGTH = 120;
export const MAX_LINE_LENGTH = 240;

// Whether a line mentions any of the players' names, as a whole word and in any case.
export function mentions(text: string, names: string[]): boolean {
  const words = new Set(text.toLocaleLowerCase().split(/[^\p{L}\p{N}]+/u));
  return names.some(name => {
    const parts = name.toLocaleLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
    return parts.length > 0 && parts.every(part => words.has(part));
  });
}

const exists = (file: string) => access(file).then(() => true, () => false);
const hash = (...parts: string[]) => createHash('sha256').update(parts.join('\n')).digest('hex').slice(0, 32);

export function elevenLabsRequest(settings: ElevenLabs, text: string): { url: string; init: RequestInit } {
  return {
    url: `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(settings.voiceId)}?output_format=mp3_44100_128`,
    init: {
      method: 'POST',
      headers: { 'xi-api-key': settings.apiKey, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
      body: JSON.stringify({ text, model_id: settings.model }),
    },
  };
}

function piperRunner(bin: string, voice: string) {
  return (text: string, out: string) => new Promise<void>((resolve, reject) => {
    const child = spawn(bin, ['--model', voice, '--output_file', out], { stdio: ['pipe', 'ignore', 'ignore'] });
    child.on('error', reject);
    child.on('exit', code => (code === 0 ? resolve() : reject(new Error(`piper exited with ${code}`))));
    child.stdin.end(text);
  });
}

export function createSpeech({ cacheDir, piper, elevenlabs, fetch: fetcher = fetch, runPiper }: SpeechOptions): Speech {
  const speak = runPiper ?? (piper ? piperRunner(piper.bin, piper.voice) : undefined);
  let piperState: EngineState = speak ? 'ready' : 'missing';
  if (piper && !runPiper) void Promise.all([exists(piper.bin), exists(piper.voice)]).then(found => { if (found.includes(false)) piperState = 'missing'; });
  let cloudFailedAt: number | undefined;
  let cloudSettings = '';
  const cloudState = (): EngineState => {
    const settings = elevenlabs?.();
    if (!settings) return 'not-set-up';
    // New settings deserve a fresh try.
    const current = JSON.stringify(settings);
    if (current !== cloudSettings) { cloudSettings = current; cloudFailedAt = undefined; }
    return cloudFailedAt !== undefined && Date.now() - cloudFailedAt < RETRY_AFTER_MS ? 'failing' : 'ready';
  };
  // One generation at a time, so a burst of narration cannot swamp the Pi or the cloud quota.
  let queue: Promise<unknown> = Promise.resolve();
  const serial = <T>(work: () => Promise<T>): Promise<T> => {
    const next = queue.then(work, work);
    queue = next.catch(() => undefined);
    return next;
  };

  async function piperAudio(text: string): Promise<Buffer> {
    if (!speak || piperState === 'missing') throw new Error('Piper is not available');
    const dir = await mkdtemp(path.join(tmpdir(), 'machine-room-piper-'));
    try {
      const out = path.join(dir, 'speech.wav');
      await serial(() => speak(text, out));
      return await readFile(out);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  }

  async function cached(file: string, make: () => Promise<Buffer>): Promise<Buffer> {
    try { return await readFile(file); } catch { /* not made yet */ }
    const body = await make();
    // Without a writable data folder the voice still works, just made again each time.
    try {
      await mkdir(path.dirname(file), { recursive: true });
      const partial = `${file}.${process.pid}.part`;
      await writeFile(partial, body);
      await rename(partial, file);
    } catch { /* not cached */ }
    return body;
  }

  async function cloud(text: string): Promise<Buffer> {
    const settings = elevenlabs!()!;
    const file = path.join(cacheDir, 'elevenlabs', `${hash(settings.voiceId, settings.model, text)}.mp3`);
    return cached(file, () => serial(async () => {
      const { url, init } = elevenLabsRequest(settings, text);
      const response = await fetcher(url, init);
      if (!response.ok) throw new Error(`ElevenLabs answered ${response.status}`);
      return Buffer.from(await response.arrayBuffer());
    }));
  }

  async function phrase(id: string, engine: VoiceEngine): Promise<Audio | undefined> {
    if (!Object.hasOwn(PHRASES, id)) return undefined;
    const text = PHRASES[id];
    if (engine === 'elevenlabs' && cloudState() === 'ready') {
      try {
        const body = await cloud(text);
        cloudFailedAt = undefined;
        return { body, type: 'audio/mpeg' };
      } catch {
        cloudFailedAt = Date.now();
      }
    }
    if (piperState !== 'ready') return undefined;
    const file = path.join(cacheDir, 'piper', `${hash(piper?.voice ?? 'test', text)}.wav`);
    try { return { body: await cached(file, () => piperAudio(text)), type: 'audio/wav' }; } catch { return undefined; }
  }

  // Names are only ever in memory: generated into a temporary folder that is removed straight away.
  async function say(text: string): Promise<Audio | undefined> {
    const clean = text.replace(/[\p{C}]+/gu, ' ').trim().slice(0, MAX_SAY_LENGTH);
    if (!clean || piperState !== 'ready') return undefined;
    try { return { body: await piperAudio(clean), type: 'audio/wav' }; } catch { return undefined; }
  }

  // Storyteller lines may go to ElevenLabs (decision 58) but never with a player's name in them; those
  // are spoken by Piper and, like `say`, never written to disk.
  async function line(text: string, engine: VoiceEngine, names: string[]): Promise<Audio | undefined> {
    const clean = text.replace(/[\p{C}]+/gu, ' ').trim().slice(0, MAX_LINE_LENGTH);
    if (!clean) return undefined;
    if (engine === 'elevenlabs' && cloudState() === 'ready' && !mentions(clean, names)) {
      try {
        const body = await cloud(clean);
        cloudFailedAt = undefined;
        return { body, type: 'audio/mpeg' };
      } catch {
        cloudFailedAt = Date.now();
      }
    }
    if (piperState !== 'ready') return undefined;
    try { return { body: await piperAudio(clean), type: 'audio/wav' }; } catch { return undefined; }
  }

  // Makes every fixed sentence ahead of time, so narration is instant during play.
  async function warm(engine: VoiceEngine): Promise<void> {
    for (const id of Object.keys(PHRASES)) await phrase(id, engine);
  }

  return { phrase, say, line, warm, status: () => ({ piper: piperState, elevenlabs: cloudState() }) };
}
