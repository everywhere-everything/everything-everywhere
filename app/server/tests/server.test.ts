import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { once } from 'node:events';
import { WebSocket } from 'ws';
import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { startServer, type Options, type Tls } from '../src/server.ts';
import { createSpeech } from '../src/speech.ts';
import { createListener } from '../src/listen.ts';
import { openStore } from '../src/store.ts';
import { createSpotify } from '../src/spotify.ts';
import type { MidiLibrary } from '../src/midi.ts';
import { emptyProfile } from '#shared/midi-profile.ts';
import type { Helper } from '../src/helper.ts';
import type { Provider } from '../src/gamekeeper/provider.ts';

async function fixture(tls?: Tls, extra: Partial<Options> = {}) {
  const dist = await mkdtemp(path.join(tmpdir(), 'machine-room-'));
  await mkdir(path.join(dist, 'platformer'));
  await mkdir(path.join(dist, 'director'));
  await writeFile(path.join(dist, 'platformer/index.html'), 'game');
  await writeFile(path.join(dist, 'director/index.html'), 'director');
  await mkdir(path.join(dist, 'phone'));
  await writeFile(path.join(dist, 'phone/index.html'), 'phone');
  await mkdir(path.join(dist, 'phone/mediapipe'));
  await writeFile(path.join(dist, 'phone/mediapipe/recogniser.wasm'), 'wasm');
  await writeFile(path.join(dist, 'secret.txt'), 'outside');
  await mkdir(path.join(dist, 'welcome'));
  await writeFile(path.join(dist, 'welcome/index.html'), 'welcome');
  const running = await startServer({ dist, port: 0, host: '127.0.0.1', statusEveryMs: 50, tls, ...extra });
  return { running, dist, cleanup: async () => { await running.close(); await rm(dist, { recursive: true }); } };
}

function nextMessage(socket: WebSocket, type = 'session', matches: (message: any) => boolean = () => true): Promise<any> {
  return new Promise(resolve => {
    const listen = (data: unknown) => {
      const message = JSON.parse(String(data));
      if (message.type !== type || !matches(message)) return;
      socket.off('message', listen);
      resolve(message);
    };
    socket.on('message', listen);
  });
}

// A Machine Room whose family finished getting started, so the TV shows the games.
function setUpStore() {
  const store = openStore(':memory:');
  store.set('family', { game: 'platformer', names: [], voice: null, music: null, welcome: 'done' });
  return store;
}

async function connect(port: number, origin?: string) {
  const socket = new WebSocket(`ws://127.0.0.1:${port}/socket`, origin ? { origin } : {});
  const first = nextMessage(socket);
  await once(socket, 'open');
  return { socket, first: await first };
}

test('a new Machine Room shows the welcome screen on the TV until getting started is done', async t => {
  const { running, cleanup } = await fixture();
  t.after(cleanup);
  const director = await connect(running.port);
  t.after(() => director.socket.close());

  const before = await fetch(`http://127.0.0.1:${running.port}/tv/`, { redirect: 'manual' });
  const welcome = await fetch(`http://127.0.0.1:${running.port}/tv/welcome/`);
  const done = nextMessage(director.socket, 'session', message => message.session.welcome === 'done');
  director.socket.send(JSON.stringify({ type: 'welcome', welcome: 'done' }));
  await done;
  const after = await fetch(`http://127.0.0.1:${running.port}/tv/`, { redirect: 'manual' });

  assert.equal(before.headers.get('location'), '/tv/welcome/');
  assert.equal(await welcome.text(), 'welcome');
  assert.equal(after.headers.get('location'), '/tv/games/platformer/');
});

test('the TV opens the chosen game under /tv/games/, and the director lives under /director/', async t => {
  const { running, cleanup } = await fixture(undefined, { store: setUpStore() });
  t.after(cleanup);

  const tv = await fetch(`http://127.0.0.1:${running.port}/tv`, { redirect: 'manual' });
  const root = await fetch(`http://127.0.0.1:${running.port}/`, { redirect: 'manual' });
  const game = await fetch(`http://127.0.0.1:${running.port}/tv/games/platformer/`);
  const director = await fetch(`http://127.0.0.1:${running.port}/director/`);

  assert.equal(tv.headers.get('location'), '/tv/games/platformer/');
  assert.equal(root.headers.get('location'), '/tv/');
  assert.equal(await game.text(), 'game');
  assert.equal(await director.text(), 'director');
});

test('kiosks set up before /tv/ still find the game at /index.html', async t => {
  const { running, cleanup } = await fixture(undefined, { store: setUpStore() });
  t.after(cleanup);

  const old = await fetch(`http://127.0.0.1:${running.port}/index.html`);

  assert.equal(old.status, 200);
  assert.equal(await old.text(), 'game');
});

test('director routes such as /director/setup get the director app', async t => {
  const { running, cleanup } = await fixture();
  t.after(cleanup);

  const setup = await fetch(`http://127.0.0.1:${running.port}/director/setup`);
  const missingFile = await fetch(`http://127.0.0.1:${running.port}/director/missing.js`);

  assert.equal(await setup.text(), 'director');
  assert.equal(missingFile.status, 404);
});

test('does not serve files outside the built folders', async t => {
  const { running, cleanup } = await fixture();
  t.after(cleanup);

  const escaped = await fetch(`http://127.0.0.1:${running.port}/%2e%2e/secret.txt`);
  const posted = await fetch(`http://127.0.0.1:${running.port}/`, { method: 'POST' });

  assert.equal(escaped.status, 404);
  assert.equal(posted.status, 405);
});

test('a director start reaches the TV with the names', async t => {
  const { running, cleanup } = await fixture();
  t.after(cleanup);
  const tv = await connect(running.port);
  const director = await connect(running.port);

  const renamed = nextMessage(tv.socket);
  director.socket.send(JSON.stringify({ type: 'rename', slot: 0, name: 'Ada' }));
  await renamed;
  const preflight = nextMessage(tv.socket);
  director.socket.send(JSON.stringify({ type: 'start' }));
  await preflight;
  // A second start skips the rest of the preflight.
  const started = nextMessage(tv.socket, 'session', message => message.session.phase === 'playing');
  director.socket.send(JSON.stringify({ type: 'start' }));
  const message = await started;

  assert.equal(tv.first.session.phase, 'waiting');
  assert.ok(tv.first.directorUrls.every((url: string) => url.endsWith(`:${running.port}/director/`)));
  assert.equal(message.session.phase, 'playing');
  assert.equal(message.session.round, 1);
  assert.deepEqual(message.session.names, ['Ada', '', '', '']);
  tv.socket.close(); director.socket.close();
});

test('a start runs the preflight, then the round begins by itself', async t => {
  const { running, cleanup } = await fixture(undefined, { preflightPace: 0.01 });
  t.after(cleanup);
  const tv = await connect(running.port);

  const sessions: any[] = [];
  tv.socket.on('message', data => { const message = JSON.parse(String(data)); if (message.type === 'session') sessions.push(message.session); });
  const playing = nextMessage(tv.socket, 'session', message => message.session.phase === 'playing');
  tv.socket.send(JSON.stringify({ type: 'start' }));
  const message = await playing;

  const parts = [...new Set(sessions.filter(session => session.phase === 'preflight').map(session => session.preflight.steps[session.preflight.step].part))];
  assert.deepEqual(parts, ['together', 'finale']);
  assert.equal(message.session.round, 1);
  assert.equal(message.session.preflight, null);
  tv.socket.close();
});

test('a device that shows its part answers, and the director sees who did', async t => {
  const { running, cleanup } = await fixture();
  t.after(cleanup);
  const tv = await connect(running.port);
  const director = await connect(running.port);

  const preflight = nextMessage(tv.socket, 'session', message => message.session.phase === 'preflight');
  director.socket.send(JSON.stringify({ type: 'start' }));
  await preflight;
  const answered = nextMessage(tv.socket, 'session', message => message.session.preflight?.results.tv === 'answered');
  tv.socket.send(JSON.stringify({ type: 'preflight-ack', part: 'tv' }));
  await answered;
  const report = nextMessage(director.socket, 'status', message => message.status.preflight !== null);
  director.socket.send(JSON.stringify({ type: 'start' }));
  const { status } = await report;

  assert.equal(status.preflight.ended, 'skipped');
  assert.deepEqual(status.preflight.results, { tv: 'answered', laptop: 'silent' });
  tv.socket.close(); director.socket.close();
});

test('directors receive Pi health and the latest TV report', async t => {
  const { running, cleanup } = await fixture();
  t.after(cleanup);
  const tv = await connect(running.port);
  const director = await connect(running.port);
  const report = { game: 'platformer', state: 'playing', players: 2, score: '◇ 1 / 4', controllers: ['DualSense'], fps: 60, viewport: '1920×1080', sound: 'on' };

  tv.socket.send(JSON.stringify({ type: 'tv-status', status: report }));
  const message = await nextMessage(director.socket, 'status', candidate => candidate.status.tv !== null);

  assert.deepEqual(message.status.tv, report);
  assert.equal(message.status.tvSeenSecondsAgo, 0);
  assert.ok(message.status.health.memory.totalBytes > 0);
  tv.socket.close(); director.socket.close();
});

test('a page from another site cannot open the socket', async t => {
  const { running, cleanup } = await fixture();
  t.after(cleanup);
  const socket = new WebSocket(`ws://127.0.0.1:${running.port}/socket`, { origin: 'http://example.com' });

  const [error] = await once(socket, 'error');

  assert.match(String(error), /403/);
});

async function selectCockpit(port: number) {
  const director = await connect(port);
  const selected = nextMessage(director.socket, 'session', message => message.session.game === 'cockpit');
  director.socket.send(JSON.stringify({ type: 'select-game', game: 'cockpit' }));
  await selected;
  return director;
}

test('repairs from the panel reach the TV, and feedback from the pilot reaches the phones', async t => {
  const { running, cleanup } = await fixture();
  t.after(cleanup);
  const director = await selectCockpit(running.port);
  const tv = await connect(running.port);
  const panel = await connect(running.port);
  const phone = await connect(running.port);

  panel.socket.send(JSON.stringify({ type: 'hello', device: 'panel' }));
  const repair = nextMessage(tv.socket, 'cockpit-input');
  panel.socket.send(JSON.stringify({ type: 'cockpit-repair', action: { kind: 'tighten', colour: 'blue' } }));
  const feedback = nextMessage(phone.socket, 'cockpit-input', message => message.input.kind === 'feedback');
  tv.socket.send(JSON.stringify({ type: 'cockpit-feedback', feeling: 'better' }));

  assert.deepEqual((await repair).input, { kind: 'repair', action: { kind: 'tighten', colour: 'blue' } });
  assert.deepEqual((await feedback).input, { kind: 'feedback', feeling: 'better' });
  for (const client of [director, tv, panel, phone]) client.socket.close();
});

test('each repair comes from the one device cast for it: the panel tightens, so the phone\'s spanner does nothing', async t => {
  const { running, cleanup } = await fixture();
  t.after(cleanup);
  const director = await selectCockpit(running.port);
  const tv = await connect(running.port);
  const panel = await connect(running.port);
  const pilotPhone = await connect(running.port);
  const phone = await connect(running.port);
  const cast = nextMessage(tv.socket, 'session', message => message.kit.tighten === 'pico-panel' && message.kit.dial === 'phone');
  panel.socket.send(JSON.stringify({ type: 'hello', device: 'panel' }));
  pilotPhone.socket.send(JSON.stringify({ type: 'hello', device: 'phone', seat: 'left' }));
  phone.socket.send(JSON.stringify({ type: 'hello', device: 'phone', seat: 'right' }));
  await cast;

  const first = nextMessage(tv.socket, 'cockpit-input');
  phone.socket.send(JSON.stringify({ type: 'cockpit-repair', action: { kind: 'tighten', colour: 'red' } }));
  phone.socket.send(JSON.stringify({ type: 'cockpit-repair', action: { kind: 'dial', level: 0.5 } }));

  assert.deepEqual((await first).input, { kind: 'repair', action: { kind: 'dial', level: 0.5 } });
  for (const client of [director, tv, panel, pilotPhone, phone]) client.socket.close();
});

test('the parent at the director can always stand in for a repair', async t => {
  const { running, cleanup } = await fixture();
  t.after(cleanup);
  const director = await selectCockpit(running.port);
  const tv = await connect(running.port);
  const panel = await connect(running.port);
  const cast = nextMessage(tv.socket, 'session', message => message.kit.tighten === 'pico-panel');
  panel.socket.send(JSON.stringify({ type: 'hello', device: 'panel' }));
  await cast;

  const repair = nextMessage(tv.socket, 'cockpit-input');
  director.socket.send(JSON.stringify({ type: 'cockpit-repair', action: { kind: 'tighten', colour: 'red' } }));

  assert.deepEqual((await repair).input, { kind: 'repair', action: { kind: 'tighten', colour: 'red' } });
  for (const client of [director, tv, panel]) client.socket.close();
});

// A keyboard plugged in before the server starts, in place of @julusian/midi.
function fakeKeyboard() {
  const name = 'Keystation 49 MK3:Keystation 49 MK3 MIDI 1 20:0';
  const state = { play: (_bytes: number[]) => {} };
  const library: MidiLibrary = {
    inputs: () => [name], outputs: () => [name],
    openInput: (_name, onMessage) => { state.play = onMessage; return { close: () => {} }; },
    openOutput: () => ({ send: () => {}, close: () => {} }),
  };
  return { library, play: (bytes: number[]) => state.play(bytes) };
}

test('a music keyboard shows in Device status, answers the preflight and turns the cockpit\'s dial', async t => {
  const keyboard = fakeKeyboard();
  const { running, cleanup } = await fixture(undefined, { midi: keyboard.library });
  t.after(cleanup);
  const director = await selectCockpit(running.port);
  const tv = await connect(running.port);

  const status = await nextMessage(director.socket, 'status');
  const answered = nextMessage(tv.socket, 'session', message => message.session.preflight?.results['music-keyboard'] === 'answered');
  director.socket.send(JSON.stringify({ type: 'start' }));
  const dial = nextMessage(tv.socket, 'cockpit-input');
  keyboard.play([0xb0, 1, 0]); keyboard.play([0xb0, 1, 64]); keyboard.play([0xb0, 1, 127]);

  assert.deepEqual(status.status.midi, { name: 'Keystation 49 MK3', output: 'present', profile: emptyProfile() });
  assert.ok(await answered);
  assert.deepEqual((await dial).input, { kind: 'repair', action: { kind: 'dial', level: 1 } });
  director.socket.close(); tv.socket.close();
});

test('directors see who is directing, only for people on the list, until that director closes', async t => {
  const { running, cleanup } = await fixture();
  t.after(cleanup);
  const watcher = await connect(running.port);
  const max = await connect(running.port);
  const stranger = await connect(running.port);
  watcher.socket.send(JSON.stringify({ type: 'people-set', people: [{ name: 'Max', title: 'in-title' }] }));
  await nextMessage(watcher.socket, 'session', message => message.session.people.length === 1);

  max.socket.send(JSON.stringify({ type: 'director-who', person: 'Max' }));
  stranger.socket.send(JSON.stringify({ type: 'director-who', person: 'Someone' }));
  const directing = await nextMessage(watcher.socket, 'status', message => message.status.devices.directors.length === 1);
  max.socket.close();
  const left = await nextMessage(watcher.socket, 'status', message => message.status.devices.directors.length === 0);

  assert.deepEqual(directing.status.devices.directors, ['Max']);
  assert.deepEqual(left.status.devices.directors, []);
  for (const client of [watcher, stranger]) client.socket.close();
});

test('only the flow bench\'s phone may be shown in a frame, and only by the Pi\'s own pages', async t => {
  const { running, dist, cleanup } = await fixture();
  t.after(cleanup);
  await mkdir(path.join(dist, 'director/flow'), { recursive: true });
  await writeFile(path.join(dist, 'director/flow/phone.html'), 'phone frame');

  const frame = await fetch(`http://127.0.0.1:${running.port}/director/flow/phone.html`);
  const director = await fetch(`http://127.0.0.1:${running.port}/director/`);

  assert.equal(frame.headers.get('content-security-policy'), "frame-ancestors 'self'");
  assert.equal(director.headers.get('content-security-policy'), "frame-ancestors 'none'");
});

test('the phone recogniser\'s WebAssembly is served as WebAssembly', async t => {
  const { running, cleanup } = await fixture();
  t.after(cleanup);

  const wasm = await fetch(`http://127.0.0.1:${running.port}/phone/mediapipe/recogniser.wasm`);

  assert.equal(wasm.headers.get('content-type'), 'application/wasm');
});

test('the TV view of the engine goes to phones and panels, and directors see who is connected', async t => {
  const { running, cleanup } = await fixture();
  t.after(cleanup);
  const director = await selectCockpit(running.port);
  const tv = await connect(running.port);
  const panel = await connect(running.port);
  const phone = await connect(running.port);
  const view = { state: 'flying', fault: { kind: 'loose', colour: 'red', code: [3, 1, 4, 4, 2], entered: 2 }, fuse: 12, wreck: null, closeness: null, malfunction: 1, dial: 0.5, repair: { n: 2, outcome: 'progress' }, rings: 3, secondsLeft: 70, best: 9 };

  panel.socket.send(JSON.stringify({ type: 'hello', device: 'panel' }));
  phone.socket.send(JSON.stringify({ type: 'hello', device: 'phone', seat: 'right' }));
  const seen = nextMessage(director.socket, 'status', message => message.status.devices.panels === 1 && message.status.devices.phones.length === 1);
  const devices = (await seen).status.devices;
  const received = nextMessage(panel.socket, 'cockpit-view');
  const seenByDirector = nextMessage(director.socket, 'cockpit-view');
  tv.socket.send(JSON.stringify({ type: 'cockpit-view', view }));

  assert.deepEqual(devices, { phones: ['right'], panels: 1, directors: [] });
  assert.deepEqual((await received).view, view);
  assert.deepEqual((await seenByDirector).view, view);
  for (const client of [director, tv, panel, phone]) client.socket.close();
});

// A throwaway self-signed certificate; openssl is on the Mac and in Debian.
async function testTls(): Promise<Tls> {
  const dir = await mkdtemp(path.join(tmpdir(), 'machine-room-tls-'));
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '1', '-subj', '/CN=localhost',
    '-keyout', path.join(dir, 'key.pem'), '-out', path.join(dir, 'cert.pem')], { stdio: 'ignore' });
  const [key, cert] = await Promise.all(['key.pem', 'cert.pem'].map(name => readFile(path.join(dir, name))));
  await rm(dir, { recursive: true });
  return { key, cert, ca: cert, port: 0 };
}

test('with a certificate, phones get an HTTPS address and the CA certificate is offered', async t => {
  const tls = await testTls();
  const { running, cleanup } = await fixture(tls);
  t.after(cleanup);

  const tv = await connect(running.port);
  const ca = await fetch(`http://127.0.0.1:${running.port}/ca.crt`);

  assert.ok(running.securePort);
  assert.ok(tv.first.phoneUrls.length > 0);
  assert.ok(tv.first.phoneUrls.every((url: string) => url.startsWith('https://') && url.endsWith(`:${running.securePort}/phone/`)));
  assert.equal(await ca.text(), tls.ca.toString());
  assert.equal(ca.headers.get('content-type'), 'application/x-x509-ca-cert');
  assert.equal(ca.headers.get('content-disposition'), null);
  const profile = await fetch(`http://127.0.0.1:${running.port}/ca.mobileconfig`);
  assert.equal(profile.headers.get('content-type'), 'application/x-apple-aspen-config');
  assert.match(await profile.text(), /<string>com\.apple\.security\.root<\/string>/);
  tv.socket.close();
});

test('without a certificate there is no HTTPS address and no CA download', async t => {
  const { running, cleanup } = await fixture();
  t.after(cleanup);

  const tv = await connect(running.port);
  const ca = await fetch(`http://127.0.0.1:${running.port}/ca.crt`);

  assert.equal(running.securePort, undefined);
  assert.deepEqual(tv.first.phoneUrls, []);
  assert.equal(ca.status, 404);
  tv.socket.close();
});

test('the TV fetches narration by sentence, in the engine the director chose', async t => {
  const cacheDir = await mkdtemp(path.join(tmpdir(), 'machine-room-cache-'));
  t.after(() => rm(cacheDir, { recursive: true, force: true }));
  const speech = createSpeech({ cacheDir, runPiper: async (text, out) => writeFile(out, `wav:${text}`) });
  const { running, cleanup } = await fixture(undefined, { speech });
  t.after(cleanup);

  const known = await fetch(`http://127.0.0.1:${running.port}/voice/phrase/cockpit-fixed`);
  const unknown = await fetch(`http://127.0.0.1:${running.port}/voice/phrase/hello-world`);
  const named = await fetch(`http://127.0.0.1:${running.port}/voice/say?text=${encodeURIComponent('Pip bestuurt nu het ruimteschip.')}`);

  assert.equal(known.headers.get('content-type'), 'audio/wav');
  assert.equal(await known.text(), 'wav:Gerepareerd! Goed gedaan.');
  assert.equal(unknown.status, 404);
  assert.equal(await named.text(), 'wav:Pip bestuurt nu het ruimteschip.');
});

test('a push-to-talk recording comes back as text and the director hears about it', async t => {
  const listener = createListener({ runWhisper: async () => ' Muziek aan.\n' });
  const { running, cleanup } = await fixture(undefined, { listener });
  t.after(cleanup);
  const director = await connect(running.port);

  const heard = nextMessage(director.socket, 'heard');
  const response = await fetch(`http://127.0.0.1:${running.port}/voice/listen`, { method: 'POST', body: new Uint8Array(100) });
  const foreign = await fetch(`http://127.0.0.1:${running.port}/voice/listen`, { method: 'POST', body: new Uint8Array(100), headers: { Origin: 'http://example.com' } });
  const status = await nextMessage(director.socket, 'status', message => message.status.voice.heard !== null);

  assert.deepEqual(await response.json(), { text: 'Muziek aan.' });
  assert.equal((await heard).text, 'Muziek aan.');
  assert.equal(foreign.status, 403);
  assert.equal(status.status.voice.heard.text, 'Muziek aan.');
  director.socket.close();
});

test('setup mode saves the ElevenLabs key without ever sending it back', async t => {
  const store = openStore(':memory:');
  const { running, cleanup } = await fixture(undefined, { store });
  t.after(cleanup);
  const director = await connect(running.port);

  director.socket.send(JSON.stringify({ type: 'setup-elevenlabs', apiKey: 'sk_secret_abcd1234', voiceId: 'voice1', model: 'eleven_multilingual_v2' }));
  const saved = await nextMessage(director.socket, 'status', message => message.status.setup.elevenlabs.key === 'saved');
  director.socket.send(JSON.stringify({ type: 'setup-elevenlabs', apiKey: null, voiceId: 'voice2', model: 'eleven_multilingual_v2' }));
  const changed = await nextMessage(director.socket, 'status', message => message.status.setup.elevenlabs.voiceId === 'voice2');

  assert.deepEqual(saved.status.setup.elevenlabs, { key: 'saved', keyEnding: '1234', voiceId: 'voice1', model: 'eleven_multilingual_v2' });
  assert.equal(JSON.stringify(changed).includes('sk_secret'), false);
  assert.equal(store.get('elevenlabs')?.apiKey, 'sk_secret_abcd1234');
  director.socket.close();
});

test('names and settings come back after a restart', async t => {
  const store = openStore(':memory:');
  const first = await fixture(undefined, { store });
  const director = await connect(first.running.port);
  const renamed = nextMessage(director.socket, 'session', message => message.session.names[0] === 'Ada');
  director.socket.send(JSON.stringify({ type: 'rename', slot: 0, name: 'Ada' }));
  await renamed;
  director.socket.close();
  await first.cleanup();

  const second = await fixture(undefined, { store });
  t.after(second.cleanup);
  const tv = await connect(second.running.port);

  assert.deepEqual(tv.first.session.names, ['Ada', '', '', '']);
  tv.socket.close();
});

test('linking Spotify starts at the Pi and is sent back to its HTTPS port', async t => {
  const store = openStore(':memory:');
  store.set('spotify', { clientId: 'abcdefghijklmnop1234', refreshToken: null, deviceName: 'WiiM' });
  const { running, cleanup } = await fixture(await testTls(), { store, spotify: createSpotify({ store }) });
  t.after(cleanup);

  const response = await fetch(`http://127.0.0.1:${running.port}/setup/spotify/login`, { redirect: 'manual' });
  const location = new URL(response.headers.get('location')!);

  assert.equal(location.origin, 'https://accounts.spotify.com');
  assert.equal(location.searchParams.get('redirect_uri'), `https://127.0.0.1:${running.securePort}/setup/spotify/callback`);
});

test('the setup page gets the activity log, then each new entry as it happens', async t => {
  const store = openStore(':memory:');
  const { running, cleanup } = await fixture(undefined, { store });
  t.after(cleanup);
  const setup = await connect(running.port);

  const all = nextMessage(setup.socket, 'activity', message => message.mode === 'all');
  setup.socket.send(JSON.stringify({ type: 'activity-request' }));
  const history = await all;
  const fresh = nextMessage(setup.socket, 'activity', message => message.mode === 'new');
  setup.socket.send(JSON.stringify({ type: 'select-game', game: 'firefly' }));
  const entry = await fresh;

  assert.equal(history.entries[0].message, 'Server started');
  assert.equal(entry.entries[0].message, 'Game chosen: Firefly Jar');
  assert.equal(store.activity(1)[0].message, 'Game chosen: Firefly Jar');
  setup.socket.close();
});

test('the setup page sees the saved inventory next to what is connected now', async t => {
  const store = openStore(':memory:');
  const { running, cleanup } = await fixture(undefined, { store });
  t.after(cleanup);
  const director = await connect(running.port);
  const inventory = { items: [{ kind: 'tv', count: 1, note: '' }, { kind: 'keyboard', count: 1, note: '' }], places: [{ name: 'Living room', note: '' }] };

  director.socket.send(JSON.stringify({ type: 'inventory-set', inventory }));
  const status = await nextMessage(director.socket, 'status', message => message.status.inventory.places.length === 1);

  assert.deepEqual(status.status.inventory.items, inventory.items);
  assert.deepEqual(status.status.inventory.connected, { pi: 1, parent: 1 });
  director.socket.close();
});

test('using a plan switches the TV to its game and carries its parameters; the family\'s own plans are kept', async t => {
  const store = openStore(':memory:');
  const { running, cleanup } = await fixture(undefined, { store });
  t.after(cleanup);
  const director = await connect(running.port);

  const switched = nextMessage(director.socket, 'session', message => message.session.plan?.id === 'cockpit-short');
  director.socket.send(JSON.stringify({ type: 'plan-activate', id: 'cockpit-short' }));
  const session = (await switched).session;
  const saved = nextMessage(director.socket, 'status', message => message.status.plans.some((plan: { id: string }) => plan.id === 'our-moon-trip'));
  director.socket.send(JSON.stringify({ type: 'plan-save', plan: { id: 'our-moon-trip', game: 'cockpit', title: 'Moon trip', parameters: { seconds: 90 } } }));
  const plans = (await saved).status.plans;

  assert.equal(session.game, 'cockpit');
  assert.equal(session.plan.parameters.seconds, 60);
  assert.deepEqual(session.plan.levers, ['fix', 'swap']);
  assert.equal(plans.find((plan: { id: string }) => plan.id === 'our-moon-trip').parameters.seconds, 90);
  assert.equal(store.get('plans')?.[0].by, 'parent');
  director.socket.close();
});

test('a world saved by the family becomes the active world everywhere and is still there after a restart', async t => {
  const store = openStore(':memory:');
  const first = await fixture(undefined, { store });
  const director = await connect(first.running.port);
  const world = { id: 'our-garden', name: 'Our Garden', theme: 'a garden', palette: { paper: '#ffffff', ink: '#000000', accent: '#225522', sky: '#cceeff' } };

  const moved = nextMessage(director.socket, 'session', message => message.session.world.id === 'our-garden');
  director.socket.send(JSON.stringify({ type: 'world-save', world }));
  director.socket.send(JSON.stringify({ type: 'world-activate', id: 'our-garden' }));
  const session = (await moved).session;
  director.socket.close();
  await first.cleanup();
  const second = await fixture(undefined, { store });
  t.after(second.cleanup);
  const tv = await connect(second.running.port);

  assert.equal(session.world.name, 'Our Garden');
  assert.equal(session.world.by, 'parent');
  assert.equal(session.world.words.cockpit.craft, 'spacecraft');
  assert.equal(tv.first.session.world.id, 'our-garden');
  tv.socket.close();
});

test('nobody can set the world directly or overwrite a built-in world', async t => {
  const store = openStore(':memory:');
  const { running, cleanup } = await fixture(undefined, { store });
  t.after(cleanup);
  const director = await connect(running.port);

  director.socket.send(JSON.stringify({ type: 'world-set', world: { id: 'x', name: 'X' } }));
  director.socket.send(JSON.stringify({ type: 'world-save', world: { id: 'star-harbour', name: 'Ours', by: 'built-in' } }));
  const moved = nextMessage(director.socket, 'session', message => message.session.world.id === 'mossbeard-wood');
  director.socket.send(JSON.stringify({ type: 'world-activate', id: 'mossbeard-wood' }));
  await moved;

  assert.equal(store.get('worlds'), undefined);
  director.socket.close();
});

test('the Spotify speaker can be changed without a new login, and a long speaker name is kept whole', async t => {
  const store = openStore(':memory:');
  store.set('spotify', { clientId: '0123456789abcdef0123456789abcdef', refreshToken: 'token', deviceName: 'WiiM' });
  const { running, cleanup } = await fixture(undefined, { store });
  t.after(cleanup);
  const director = await connect(running.port);

  const saved = nextMessage(director.socket, 'status', message => message.status.setup.spotify.deviceName === 'WiiM Pro Living Room Shelf');
  director.socket.send(JSON.stringify({ type: 'setup-spotify', clientId: '0123456789abcdef0123456789abcdef', deviceName: 'WiiM Pro Living Room Shelf' }));
  await saved;

  assert.equal(store.get('spotify')?.refreshToken, 'token');
  director.socket.close();
});

test('while the lab is open the TV is sent there, and the lab\'s preflight comes back to the lab', async t => {
  const { running, cleanup } = await fixture(undefined, { store: setUpStore(), preflightPace: 0.01 });
  t.after(cleanup);
  const director = await connect(running.port);
  t.after(() => director.socket.close());

  const opened = nextMessage(director.socket, 'session', message => message.session.lab !== null);
  director.socket.send(JSON.stringify({ type: 'lab-open', experiment: 'preflight-sound' }));
  await opened;
  const tv = await fetch(`http://127.0.0.1:${running.port}/tv/`, { redirect: 'manual' });
  const preflight = nextMessage(director.socket, 'session', message => message.session.phase === 'preflight');
  const back = nextMessage(director.socket, 'session', message => message.session.phase === 'waiting');
  director.socket.send(JSON.stringify({ type: 'lab-preflight' }));
  await preflight;
  const after = await back;

  assert.equal(tv.headers.get('location'), '/tv/lab/');
  assert.equal(after.session.round, 0);
  assert.equal(after.session.lab.experiment, 'preflight-sound');
});

test('a start while the lab is open closes the lab and begins a round', async t => {
  const { running, cleanup } = await fixture(undefined, { store: setUpStore(), preflightPace: 0.01 });
  t.after(cleanup);
  const director = await connect(running.port);
  t.after(() => director.socket.close());
  const opened = nextMessage(director.socket, 'session', message => message.session.lab !== null);
  director.socket.send(JSON.stringify({ type: 'lab-open', experiment: 'screen' }));
  await opened;

  const playing = nextMessage(director.socket, 'session', message => message.session.phase === 'playing');
  director.socket.send(JSON.stringify({ type: 'start' }));
  const after = await playing;
  const tv = await fetch(`http://127.0.0.1:${running.port}/tv/`, { redirect: 'manual' });

  assert.equal(after.session.lab, null);
  assert.equal(after.session.round, 1);
  assert.notEqual(tv.headers.get('location'), '/tv/lab/');
});

test('the lab can hear a sentence in another language and voice than the family\'s', async t => {
  const cacheDir = await mkdtemp(path.join(tmpdir(), 'machine-room-cache-'));
  t.after(() => rm(cacheDir, { recursive: true, force: true }));
  const speech = createSpeech({ cacheDir, runPiper: async (text, out) => writeFile(out, `wav:${text}`) });
  const { running, cleanup } = await fixture(undefined, { speech });
  t.after(cleanup);

  const english = await fetch(`http://127.0.0.1:${running.port}/voice/phrase/cockpit-fixed?language=en&engine=piper`);
  const odd = await fetch(`http://127.0.0.1:${running.port}/voice/phrase/cockpit-fixed?language=fr&engine=piper`);

  assert.equal(await english.text(), 'wav:Fixed! Well done.');
  assert.equal(await odd.text(), 'wav:Gerepareerd! Goed gedaan.');
});

test('in the lab a phone\'s readings reach the TV, and its ping comes back to it alone', async t => {
  const { running, cleanup } = await fixture(undefined, { store: setUpStore() });
  t.after(cleanup);
  const tv = await connect(running.port);
  const phone = await connect(running.port);
  t.after(() => { tv.socket.close(); phone.socket.close(); });
  phone.socket.send(JSON.stringify({ type: 'hello', device: 'phone', seat: 'left' }));
  const opened = nextMessage(tv.socket, 'session', message => message.session.lab !== null);
  tv.socket.send(JSON.stringify({ type: 'lab-open', experiment: 'phone' }));
  await opened;

  const reading = nextMessage(tv.socket, 'lab-event');
  phone.socket.send(JSON.stringify({ type: 'lab-phone-report', report: { kind: 'tilt', sideways: 10, forwards: -5 } }));
  const atTv = await reading;
  const pong = nextMessage(phone.socket, 'lab-event');
  phone.socket.send(JSON.stringify({ type: 'lab-phone-report', report: { kind: 'ping', id: 7 } }));
  const back = await pong;

  assert.deepEqual(atTv.event, { source: 'phone', seat: 'left', report: { kind: 'tilt', sideways: 10, forwards: -5 } });
  assert.deepEqual(back.event.report, { kind: 'ping', id: 7 });
});

test('the live picture\'s connection details pass between the offering phone and the TV, and nowhere else', async t => {
  const { running, cleanup } = await fixture(undefined, { store: setUpStore() });
  t.after(cleanup);
  const tv = await connect(running.port);
  const phone = await connect(running.port);
  const director = await connect(running.port);
  t.after(() => { tv.socket.close(); phone.socket.close(); director.socket.close(); });
  phone.socket.send(JSON.stringify({ type: 'hello', device: 'phone', seat: 'left' }));
  tv.socket.send(JSON.stringify({ type: 'tv-status', status: { game: 'platformer', state: 'waiting', players: 0, score: '', controllers: [], fps: 60, viewport: '1920×1080', sound: 'on' } }));
  const opened = nextMessage(tv.socket, 'session', message => message.session.lab !== null);
  director.socket.send(JSON.stringify({ type: 'lab-open', experiment: 'live-picture' }));
  await opened;
  const directorHeard: unknown[] = [];
  director.socket.on('message', data => { const message = JSON.parse(String(data)); if (message.type === 'lab-event' && message.event.source === 'live-picture') directorHeard.push(message); });

  const atTv = nextMessage(tv.socket, 'lab-event', message => message.event.source === 'live-picture');
  phone.socket.send(JSON.stringify({ type: 'lab-picture-signal', signal: { kind: 'offer', sdp: 'v=0\r\n' } }));
  const offer = await atTv;
  const atPhone = nextMessage(phone.socket, 'lab-event', message => message.event.source === 'live-picture');
  tv.socket.send(JSON.stringify({ type: 'lab-picture-signal', signal: { kind: 'answer', sdp: 'v=0\r\n' } }));
  const answer = await atPhone;

  assert.deepEqual(offer.event, { source: 'live-picture', signal: { kind: 'offer', sdp: 'v=0\r\n' } });
  assert.deepEqual(answer.event, { source: 'live-picture', signal: { kind: 'answer', sdp: 'v=0\r\n' } });
  assert.deepEqual(directorHeard, []);
});

test('in the lab the Pico panel\'s presses are shown on the TV and repair nothing', async t => {
  const { running, cleanup } = await fixture(undefined, { store: setUpStore() });
  t.after(cleanup);
  const tv = await connect(running.port);
  const panel = await connect(running.port);
  t.after(() => { tv.socket.close(); panel.socket.close(); });
  panel.socket.send(JSON.stringify({ type: 'hello', device: 'panel' }));
  const opened = nextMessage(tv.socket, 'session', message => message.session.lab !== null);
  tv.socket.send(JSON.stringify({ type: 'lab-open', experiment: 'pico-panel' }));
  await opened;
  const inputs: unknown[] = [];
  tv.socket.on('message', data => { const message = JSON.parse(String(data)); if (message.type === 'cockpit-input') inputs.push(message); });

  // The Pi's answer to opening the lab may still be on its way, so wait for the panel's own event.
  const press = nextMessage(tv.socket, 'lab-event', message => message.event.source === 'pico-panel');
  panel.socket.send(JSON.stringify({ type: 'cockpit-repair', action: { kind: 'tighten', colour: 'green' } }));
  const event = await press;

  assert.deepEqual(event.event, { source: 'pico-panel', colour: 'green' });
  assert.deepEqual(inputs, []);
});

test('a parent\'s answer in the lab reaches the TV with how long it took', async t => {
  const { running, cleanup } = await fixture(undefined, { store: setUpStore() });
  t.after(cleanup);
  const director = await connect(running.port);
  t.after(() => director.socket.close());
  const opened = nextMessage(director.socket, 'session', message => message.session.lab?.ask);
  director.socket.send(JSON.stringify({ type: 'lab-open', experiment: 'parent' }));
  director.socket.send(JSON.stringify({ type: 'lab-parent-ask', ask: { kind: 'colour', colour: 'blue' } }));
  await opened;

  const answered = nextMessage(director.socket, 'lab-event');
  director.socket.send(JSON.stringify({ type: 'lab-parent-answer', answer: 'yes' }));
  const event = await answered;

  assert.equal(event.event.source, 'parent');
  assert.equal(event.event.ask.answer, 'yes');
  assert.ok(event.event.ms >= 0);
});

test('every Dev lab button gets an answer from the Pi, even when nothing can happen', async t => {
  const { running, cleanup } = await fixture(undefined, { store: setUpStore() });
  t.after(cleanup);
  const director = await connect(running.port);
  t.after(() => director.socket.close());

  const opened = nextMessage(director.socket, 'lab-event', message => message.event.source === 'dev-lab');
  director.socket.send(JSON.stringify({ type: 'lab-open', experiment: 'pico-panel' }));
  const openAnswer = await opened;
  const buzzed = nextMessage(director.socket, 'lab-event', message => message.event.source === 'dev-lab');
  director.socket.send(JSON.stringify({ type: 'lab-pico-buzz' }));
  const buzzAnswer = await buzzed;

  assert.equal(openAnswer.event.outcome, 'not-possible');
  assert.match(openAnswer.event.text, /no TV/);
  assert.deepEqual(buzzAnswer.event, { source: 'dev-lab', outcome: 'not-possible', text: 'No Pico panel is connected.' });
});

test('Madscan\'s live picture passes between the searcher\'s phone and the TV only during a round', async t => {
  const store = openStore(':memory:');
  store.set('family', { game: 'madscan', names: [], voice: null, music: null, welcome: 'done', madscan: { placements: [{ card: 1, egg: 'golden' }] } });
  const { running, cleanup } = await fixture(undefined, { store, preflightPace: 0.01 });
  t.after(cleanup);
  const tv = await connect(running.port);
  const searcher = await connect(running.port);
  const sitter = await connect(running.port);
  t.after(() => { tv.socket.close(); searcher.socket.close(); sitter.socket.close(); });
  searcher.socket.send(JSON.stringify({ type: 'hello', device: 'phone', seat: 'left' }));
  sitter.socket.send(JSON.stringify({ type: 'hello', device: 'phone', seat: 'right' }));
  tv.socket.send(JSON.stringify({ type: 'tv-status', status: { game: 'madscan', state: 'waiting', players: 0, score: '', controllers: [], fps: 60, viewport: '1920×1080', sound: 'on' } }));
  const atTv = nextMessage(tv.socket, 'madscan-signal');
  searcher.socket.send(JSON.stringify({ type: 'madscan-signal', signal: { kind: 'offer', sdp: 'v=0 before the round' } }));
  const playing = nextMessage(tv.socket, 'session', message => message.session.phase === 'playing');
  tv.socket.send(JSON.stringify({ type: 'start' }));
  tv.socket.send(JSON.stringify({ type: 'start' }));
  await playing;

  sitter.socket.send(JSON.stringify({ type: 'madscan-signal', signal: { kind: 'offer', sdp: 'v=0 from the sitter' } }));
  searcher.socket.send(JSON.stringify({ type: 'madscan-signal', signal: { kind: 'offer', sdp: 'v=0 from the searcher' } }));
  const offer = await atTv;
  const atSearcher = nextMessage(searcher.socket, 'madscan-signal');
  tv.socket.send(JSON.stringify({ type: 'madscan-signal', signal: { kind: 'answer', sdp: 'v=0 from the TV' } }));
  const answer = await atSearcher;

  assert.deepEqual(offer.signal, { kind: 'offer', sdp: 'v=0 from the searcher' });
  assert.deepEqual(answer.signal, { kind: 'answer', sdp: 'v=0 from the TV' });
});

test('the cockpit engineer\'s camera passes to the TV only during a round, and never from the pilot\'s phone', async t => {
  const store = openStore(':memory:');
  store.set('family', { game: 'cockpit', names: [], voice: null, music: null, welcome: 'done' });
  const { running, cleanup } = await fixture(undefined, { store, preflightPace: 0.01 });
  t.after(cleanup);
  const tv = await connect(running.port);
  const pilot = await connect(running.port);
  const engineer = await connect(running.port);
  t.after(() => { tv.socket.close(); pilot.socket.close(); engineer.socket.close(); });
  pilot.socket.send(JSON.stringify({ type: 'hello', device: 'phone', seat: 'left' }));
  engineer.socket.send(JSON.stringify({ type: 'hello', device: 'phone', seat: 'right' }));
  tv.socket.send(JSON.stringify({ type: 'tv-status', status: { game: 'cockpit', state: 'waiting', players: 2, score: '', controllers: [], fps: 60, viewport: '1920×1080', sound: 'on' } }));
  const atTv = nextMessage(tv.socket, 'cockpit-signal');
  engineer.socket.send(JSON.stringify({ type: 'cockpit-signal', signal: { kind: 'offer', sdp: 'v=0 before the round' } }));
  const playing = nextMessage(tv.socket, 'session', message => message.session.phase === 'playing');
  tv.socket.send(JSON.stringify({ type: 'start' }));
  tv.socket.send(JSON.stringify({ type: 'start' }));
  await playing;

  pilot.socket.send(JSON.stringify({ type: 'cockpit-signal', signal: { kind: 'offer', sdp: 'v=0 from the pilot' } }));
  engineer.socket.send(JSON.stringify({ type: 'cockpit-signal', signal: { kind: 'offer', sdp: 'v=0 from the engineer' } }));
  const offer = await atTv;
  const atEngineer = nextMessage(engineer.socket, 'cockpit-signal');
  tv.socket.send(JSON.stringify({ type: 'cockpit-signal', signal: { kind: 'answer', sdp: 'v=0 from the TV' } }));
  const answer = await atEngineer;

  assert.deepEqual(offer.signal, { kind: 'offer', sdp: 'v=0 from the engineer' });
  assert.deepEqual(answer.signal, { kind: 'answer', sdp: 'v=0 from the TV' });
});

// A Pi helper that only notes which actions it was asked for, and providers that are never ready.
function pretendHelper(asked: string[]): Helper {
  return { available: async () => true, run: async action => { asked.push(action); return { ok: true, output: '' }; } };
}
const asleep = (): Provider => ({ state: () => 'not-set-up', turn: async () => { throw new Error('no key'); }, json: async () => { throw new Error('no key'); } });

test('the setup page can shut the Pi down through the helper, and a phone cannot', async t => {
  const asked: string[] = [];
  const { running, cleanup } = await fixture(undefined, { store: setUpStore(), ai: { claude: asleep(), openai: asleep(), helper: pretendHelper(asked) } });
  t.after(cleanup);
  const director = await connect(running.port);
  const phone = await connect(running.port);
  t.after(() => { director.socket.close(); phone.socket.close(); });
  phone.socket.send(JSON.stringify({ type: 'hello', device: 'phone', seat: 'left' }));
  phone.socket.send(JSON.stringify({ type: 'pi-shutdown' }));
  await new Promise(resolve => setTimeout(resolve, 100));
  const before = [...asked];

  director.socket.send(JSON.stringify({ type: 'pi-shutdown' }));
  await new Promise(resolve => setTimeout(resolve, 100));

  assert.deepEqual(before.filter(action => action === 'shutdown'), []);
  assert.deepEqual(asked.filter(action => action === 'shutdown'), ['shutdown']);
});

test('a message over the size limit closes only that socket, and a camera\'s offer fits', async t => {
  const { running, cleanup } = await fixture(undefined, { store: setUpStore() });
  t.after(cleanup);
  const greedy = await connect(running.port);
  const director = await connect(running.port);
  t.after(() => director.socket.close());

  const closed = once(greedy.socket, 'close');
  greedy.socket.send('x'.repeat(64 * 1024));
  await closed;
  const opened = nextMessage(director.socket, 'session', message => message.session.lab?.experiment === 'live-picture');
  director.socket.send(JSON.stringify({ type: 'lab-open', experiment: 'live-picture', padding: 'x'.repeat(8000) }));
  const later = await connect(running.port);
  later.socket.close();

  assert.equal((await opened).session.lab.experiment, 'live-picture');
});
