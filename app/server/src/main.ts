import { mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { startServer, type Tls } from './server.ts';
import { createSpeech } from './speech.ts';
import { createListener } from './listen.ts';
import { createSpotify } from './spotify.ts';
import { createMusic } from './music.ts';
import { DEFAULT_WORLD } from '#shared/worlds.ts';
import { openStore } from './store.ts';
import { createClaude } from './gamekeeper/claude.ts';
import { createOpenai } from './gamekeeper/openai.ts';
import { createHelper } from './helper.ts';
import { openFamilyArt } from './family-art.ts';
import { USB_ROOT } from './usb.ts';

// Player names are kept in memory only and never logged.
const port = Number(process.env.PORT ?? 8080);
const host = process.env.HOST || undefined;
const dist = process.env.DIST ?? 'dist';
// TLS_DIR holds server.key, server.crt and ca.crt from deployment/tls/make-certs.sh; without it there is no HTTPS port.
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
// DATA_DIR is the one writable folder: the database (family state and the credentials from the setup page)
// and the voice cache. Credentials are never logged.
const dataDir = process.env.DATA_DIR ?? '.local/data';
await mkdir(dataDir, { recursive: true });
const store = openStore(path.join(dataDir, 'machine-room.db'));
// The family's drawings, photo and voice takes; `yarn dev` points this at .local/family-art.
const familyArt = openFamilyArt(process.env.FAMILY_ART ?? path.join(dataDir, 'family-art'));
const env = (name: string) => process.env[name] || undefined;
const piperBin = env('PIPER_BIN'), piperVoice = env('PIPER_VOICE'), piperVoiceEnglish = env('PIPER_VOICE_EN');
const whisperBin = env('WHISPER_BIN'), whisperModel = env('WHISPER_MODEL');
const speech = createSpeech({
  cacheDir: path.join(dataDir, 'voice'),
  piper: piperBin && piperVoice ? { bin: piperBin, voices: { nl: piperVoice, en: piperVoiceEnglish ?? piperVoice } } : undefined,
  elevenlabs: () => store.get('elevenlabs'),
});
const listener = createListener({ whisper: whisperBin && whisperModel ? { bin: whisperBin, model: whisperModel } : undefined });
const spotify = createSpotify({ store });
// Songs are kept per world; the active world is saved with the family's settings.
const music = createMusic({ spotify, store, world: () => String(store.get('family')?.world ?? DEFAULT_WORLD.id) });
// The gamekeeper: Claude and OpenAI by API key, and the Pi helper's socket when it is mounted.
const ai = {
  claude: createClaude({ apiKey: () => store.get('anthropic')?.apiKey }),
  openai: createOpenai({ apiKey: () => store.get('openai')?.apiKey }),
  helper: createHelper(env('HELPER_SOCKET')),
};
const running = await startServer({ dist, port, host, deck: process.env.STREAM_DECK !== 'off', midi: process.env.MIDI === 'off' ? 'off' : 'on', tls, speech, listener, music, spotify, store, ai, familyArt, preflight: 'off', usbRoot: process.env.USB_ROOT ?? USB_ROOT });
// Every fixed sentence is made ahead of play, from ElevenLabs once and from Piper as the fallback.
void speech.warm('elevenlabs').then(() => speech.warm('piper'));
console.log(`Machine Room is serving on port ${running.port}${running.securePort ? ` and HTTPS ${running.securePort}` : ''}.`);
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.on(signal, () => void running.close().then(() => { store.close(); process.exit(0); }));
