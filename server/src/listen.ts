// Speech recognition with whisper.cpp on the Pi. A child's recording lives in a temporary file only
// while whisper reads it; neither the audio nor the text is stored or logged.
import { execFile } from 'node:child_process';
import { access, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { EngineState } from '../../shared/protocol.ts';
import { DEFAULT_LANGUAGE, type Language } from '../../shared/i18n.ts';

export type ListenOptions = {
  whisper?: { bin: string; model: string };
  // Turns a WAV file into whisper's printed output; replaced in tests.
  runWhisper?: (file: string, language: Language) => Promise<string>;
};
export type Listener = { transcribe: (wav: Buffer, language?: Language) => Promise<string>; status: () => EngineState };

export const MAX_RECORDING_BYTES = 16000 * 2 * 15 + 44; // fifteen seconds of 16 kHz, 16-bit mono WAV

// whisper prints the text, sometimes with markers for silence or noise such as [BLANK_AUDIO] or (muziek).
export function parseWhisper(output: string): string {
  return output
    .replace(/\[[^\]]*\]|\([^)]*\)|\*[^*]*\*/g, ' ')
    .split('\n').map(line => line.trim()).filter(Boolean).join(' ')
    .replace(/\s+/g, ' ').trim();
}

function whisperRunner(bin: string, model: string) {
  return (file: string, language: Language) => new Promise<string>((resolve, reject) => {
    execFile(bin, ['-m', model, '-l', language, '-nt', '-np', '-t', '4', '-f', file], { timeout: 30_000, maxBuffer: 1 << 20 },
      (error, stdout) => (error ? reject(error) : resolve(stdout)));
  });
}

export function createListener({ whisper, runWhisper }: ListenOptions): Listener {
  const run = runWhisper ?? (whisper ? whisperRunner(whisper.bin, whisper.model) : undefined);
  let state: EngineState = run ? 'ready' : 'missing';
  if (whisper && !runWhisper) void Promise.all([access(whisper.bin), access(whisper.model)]).catch(() => { state = 'missing'; });
  // One recording at a time: whisper uses every core of the Pi while it works.
  let queue: Promise<unknown> = Promise.resolve();

  async function transcribe(wav: Buffer, language: Language = DEFAULT_LANGUAGE): Promise<string> {
    if (!run || state === 'missing') throw new Error('Speech recognition is not available');
    const work = async () => {
      const dir = await mkdtemp(path.join(tmpdir(), 'machine-room-listen-'));
      try {
        const file = path.join(dir, 'speech.wav');
        await writeFile(file, wav);
        return parseWhisper(await run(file, language));
      } finally {
        await rm(dir, { recursive: true, force: true });
      }
    };
    const next = queue.then(work, work);
    queue = next.catch(() => undefined);
    return next;
  }

  return { transcribe, status: () => state };
}
