import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { startServer, type Tls } from './server.ts';
import { createSpeech } from './speech.ts';
import { createListener } from './listen.ts';
import { createSpotify } from './spotify.ts';
import { createMusic } from './music.ts';

// Player names are kept in memory only and never logged.
const port = Number(process.env.PORT ?? 8080);
const host = process.env.HOST || undefined;
const dist = process.env.DIST ?? 'dist';
// TLS_DIR holds server.key, server.crt and ca.crt from scripts/tls/make-certs.sh; without it there is no HTTPS port.
async function readTls(dir: string | undefined): Promise<Tls | undefined> {
  if (!dir) return undefined;
  const [key, cert, ca] = await Promise.all(['server.key', 'server.crt', 'ca.crt'].map(name => readFile(path.join(dir, name))));
  return { key, cert, ca, port: Number(process.env.HTTPS_PORT ?? 8443) };
}
// A missing or unreadable certificate leaves the phones without a camera, but the TV and director keep working.
const tls = await readTls(process.env.TLS_DIR || undefined).catch((error: Error) => {
  console.error(`No HTTPS for the phones: ${error.message}`);
  return undefined;
});
// DATA_DIR is the one writable folder: the voice cache, the Spotify login and the music settings.
// Secrets (the ElevenLabs key) come from the environment and are never logged.
const dataDir = process.env.DATA_DIR ?? '.local/data';
const env = (name: string) => process.env[name] || undefined;
const piperBin = env('PIPER_BIN'), piperVoice = env('PIPER_VOICE');
const whisperBin = env('WHISPER_BIN'), whisperModel = env('WHISPER_MODEL');
const apiKey = env('ELEVENLABS_API_KEY'), voiceId = env('ELEVENLABS_VOICE_ID');
const speech = createSpeech({
  cacheDir: path.join(dataDir, 'voice'),
  piper: piperBin && piperVoice ? { bin: piperBin, voice: piperVoice } : undefined,
  elevenlabs: apiKey && voiceId ? { apiKey, voiceId, model: env('ELEVENLABS_MODEL') ?? 'eleven_multilingual_v2' } : undefined,
});
const listener = createListener({ whisper: whisperBin && whisperModel ? { bin: whisperBin, model: whisperModel } : undefined });
const spotify = createSpotify({ file: path.join(dataDir, 'spotify.json'), deviceName: env('SPOTIFY_DEVICE') ?? 'WiiM' });
const music = createMusic({ spotify, file: path.join(dataDir, 'music.json') });
const running = await startServer({ dist, port, host, deck: process.env.STREAM_DECK !== 'off', tls, speech, listener, music });
// Every fixed sentence is made ahead of play, from ElevenLabs once and from Piper as the fallback.
void speech.warm('elevenlabs').then(() => speech.warm('piper'));
console.log(`Machine Room is serving on port ${running.port}${running.securePort ? ` and HTTPS ${running.securePort}` : ''}.`);
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.on(signal, () => void running.close().then(() => process.exit(0)));
