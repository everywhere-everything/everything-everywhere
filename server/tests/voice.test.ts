import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createSpeech, elevenLabsRequest } from '../src/speech.ts';
import { createListener, parseWhisper } from '../src/listen.ts';
import { PHRASES } from '../../shared/phrases.ts';

async function folder(t: test.TestContext) {
  const dir = await mkdtemp(path.join(tmpdir(), 'machine-room-voice-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  return dir;
}

// A stand-in Piper that writes the text it was given as the "audio".
function fakePiper(spoken: string[]) {
  return async (text: string, out: string) => { spoken.push(text); await writeFile(out, `wav:${text}`); };
}

function fakeElevenLabs(calls: string[], status = 200) {
  return (async (url: string, init: RequestInit) => {
    calls.push(JSON.parse(String(init.body)).text);
    return new Response(status === 200 ? 'mp3' : 'nope', { status });
  }) as unknown as typeof fetch;
}

test('a fixed sentence comes from ElevenLabs once and from the cache after that', async t => {
  const cacheDir = await folder(t);
  const calls: string[] = [];
  const speech = createSpeech({ cacheDir, elevenlabs: () => ({ apiKey: 'k', voiceId: 'v', model: 'm' }), fetch: fakeElevenLabs(calls), runPiper: fakePiper([]) });

  const first = await speech.phrase('cockpit-fixed', 'elevenlabs');
  const second = await speech.phrase('cockpit-fixed', 'elevenlabs');

  assert.equal(first?.type, 'audio/mpeg');
  assert.equal(second?.body.toString(), 'mp3');
  assert.deepEqual(calls, [PHRASES.nl['cockpit-fixed']]);
});

test('when ElevenLabs fails, Piper speaks and the cloud is marked as failing', async t => {
  const cacheDir = await folder(t);
  const spoken: string[] = [];
  const speech = createSpeech({ cacheDir, elevenlabs: () => ({ apiKey: 'k', voiceId: 'v', model: 'm' }), fetch: fakeElevenLabs([], 401), runPiper: fakePiper(spoken) });

  const audio = await speech.phrase('cockpit-start', 'elevenlabs');

  assert.equal(audio?.type, 'audio/wav');
  assert.deepEqual(spoken, [PHRASES.nl['cockpit-start']]);
  assert.equal(speech.status().elevenlabs, 'failing');
});

test('unknown sentences are refused rather than spoken', async t => {
  const calls: string[] = [];
  const speech = createSpeech({ cacheDir: await folder(t), elevenlabs: () => ({ apiKey: 'k', voiceId: 'v', model: 'm' }), fetch: fakeElevenLabs(calls), runPiper: fakePiper([]) });

  const audio = await speech.phrase('anything I like', 'elevenlabs');

  assert.equal(audio, undefined);
  assert.deepEqual(calls, []);
});

test('a sentence with a name is spoken by Piper only and never written to the cache', async t => {
  const cacheDir = await folder(t);
  const calls: string[] = [];
  const spoken: string[] = [];
  const speech = createSpeech({ cacheDir, elevenlabs: () => ({ apiKey: 'k', voiceId: 'v', model: 'm' }), fetch: fakeElevenLabs(calls), runPiper: fakePiper(spoken) });

  const audio = await speech.say('Pip bestuurt nu het ruimteschip.\u0007');

  assert.equal(audio?.body.toString(), 'wav:Pip bestuurt nu het ruimteschip.');
  assert.deepEqual(calls, []);
  assert.deepEqual(await readdir(cacheDir), []);
});

test('the ElevenLabs request names the voice, model and key', () => {
  const { url, init } = elevenLabsRequest({ apiKey: 'secret', voiceId: 'abc 1', model: 'eleven_multilingual_v2' }, 'Hallo');

  assert.equal(url, 'https://api.elevenlabs.io/v1/text-to-speech/abc%201?output_format=mp3_44100_128');
  assert.equal((init.headers as Record<string, string>)['xi-api-key'], 'secret');
  assert.deepEqual(JSON.parse(String(init.body)), { text: 'Hallo', model_id: 'eleven_multilingual_v2' });
});

test('without Piper or a key, the narrator stays quiet', async t => {
  const speech = createSpeech({ cacheDir: await folder(t) });

  const audio = await speech.phrase('cockpit-start', 'elevenlabs');

  assert.equal(audio, undefined);
  assert.deepEqual(speech.status(), { piper: 'missing', elevenlabs: 'not-set-up' });
});

test("whisper's markers for silence and noise are dropped from the text", () => {
  const output = '\n [BLANK_AUDIO]\n Het rode onderdeel (muziek) zit los.\n *lacht* \n';

  assert.equal(parseWhisper(output), 'Het rode onderdeel zit los.');
});

test('a recording is handed to whisper as a file that is gone afterwards', async t => {
  const seen: string[] = [];
  const listener = createListener({ runWhisper: async file => { seen.push(file); return ' Start het spel.\n'; } });

  const text = await listener.transcribe(Buffer.from('RIFF....WAVE'));

  assert.equal(text, 'Start het spel.');
  await assert.rejects(readdir(path.dirname(seen[0])));
});

test('a storyteller line goes to ElevenLabs unless it holds a player name', async t => {
  const cacheDir = await folder(t);
  const calls: string[] = [];
  const spoken: string[] = [];
  const speech = createSpeech({ cacheDir, elevenlabs: () => ({ apiKey: 'k', voiceId: 'v', model: 'm' }), fetch: fakeElevenLabs(calls), runPiper: fakePiper(spoken) });

  const story = await speech.line('De sterren fonkelen boven het ruimtestation.', 'elevenlabs', ['Pip', 'Anna Maria']);
  const named = await speech.line('Goed gevlogen, pip!', 'elevenlabs', ['Pip', 'Anna Maria']);

  assert.equal(story?.type, 'audio/mpeg');
  assert.equal(named?.type, 'audio/wav');
  assert.deepEqual(calls, ['De sterren fonkelen boven het ruimtestation.']);
  assert.deepEqual(spoken, ['Goed gevlogen, pip!']);
});

test('each language is spoken by its own Piper voice and its own sentences', async t => {
  const cacheDir = await folder(t);
  const used: string[] = [];
  const runPiper = async (text: string, out: string, language: string) => { used.push(`${language}:${text}`); await writeFile(out, 'wav'); };
  const speech = createSpeech({ cacheDir, runPiper });

  await speech.phrase('cockpit-fixed', 'piper', 'en');
  await speech.phrase('cockpit-fixed', 'piper', 'nl');
  await speech.say('Pip is now flying the spaceship.', 'en');

  assert.deepEqual(used, ['en:Fixed! Well done.', 'nl:Gerepareerd! Goed gedaan.', 'en:Pip is now flying the spaceship.']);
});

test('speech recognition is told the language to listen for', async t => {
  const heard: string[] = [];
  const listener = createListener({ runWhisper: async (_file, language) => { heard.push(language); return 'hello'; } });

  await listener.transcribe(Buffer.from('wav'), 'en');
  await listener.transcribe(Buffer.from('wav'));

  assert.deepEqual(heard, ['en', 'nl']);
});
