import { createServer, type IncomingMessage, type ServerResponse, type Server } from 'node:http';
import { createServer as createSecureServer } from 'node:https';
import { readFile, stat } from 'node:fs/promises';
import { networkInterfaces, hostname } from 'node:os';
import path from 'node:path';
import type { Duplex } from 'node:stream';
import { WebSocketServer, type WebSocket } from 'ws';
import { GAMES, GAME_PATHS, SOCKET_PATH, TV_PATH, WELCOME_PATH } from '#shared/protocol.ts';
import { LAB_PATH, type LabEvent } from '#shared/lab.ts';
import { labAck, roomAck, type Room } from './lab-ack.ts';
import { isLanguage } from '#shared/i18n.ts';
import type { CockpitView, Command, Health, Seat, ServerMessage, Session, Status, TvStatus, WifiBand } from '#shared/protocol.ts';
import { parseBand, parsePmic, readHealth } from './health.ts';
import { mobileConfig } from './profile.ts';
import type { Speech, Audio } from './speech.ts';
import { MAX_RECORDING_BYTES, type Listener } from './listen.ts';
import type { Music } from './music.ts';
import { DEFAULT_DEVICE, type Spotify } from './spotify.ts';
import type { Store } from './store.ts';
import { describeChanges, describeCommand, describeLabEvent, type Note, type Snapshot } from './activity.ts';
import type { Helper } from './helper.ts';
import { createPaper } from '#devices/paper/server/paper.ts';
import { isPng } from '#devices/paper/server/png.ts';
import { MAX_PAGE_BYTES } from '#devices/paper/paper.ts';
import type { PaperDevice } from '#devices/paper/paper.ts';
import type { Connected, DeviceKind, Inventory } from '#devices/capabilities.ts';
import { accepts, bindCockpit, cockpitKit } from '#games/cockpit/casting.ts';
import { BUILT_IN_PLANS, checkPlan, type GamePlan } from '#shared/plans.ts';
import { BUILT_IN_WORLDS, checkWorld, gameTitle, localised, summary, type World } from '#shared/worlds.ts';
import { startDeck, type Deck } from '#devices/stream-deck/server/deck.ts';
import type { FamilyArt } from './family-art.ts';
import { readUsb } from '#devices/server/usb.ts';
import { FAMILY_ART_PATH, MAX_PICTURE_BYTES, takeListing } from '#shared/family-art.ts';
import { startMidi, type Midi, type MidiLibrary, type Profiles } from '#devices/music-keyboard/server/midi.ts';
import { checkProfile, describeProfile } from '#devices/music-keyboard/midi-profile.ts';
import { answer, currentPart, planPreflight, preflightNeed, startPreflight, type PreflightReport } from '#shared/preflight.ts';
import { DEFAULT_ELEVENLABS_MODEL, applyCommand, familyOf, parseCommand, restoreSession } from './session.ts';

// `deck` looks for a Stream Deck and `midi` for a music keyboard; tests leave them off so they never touch real USB
// devices, or pass a fake MIDI library.
// `tls` adds an HTTPS port for the phones, whose browsers only open the camera on a secure page;
// `ca` is the public certificate phones install to trust it, offered at /ca.crt.
export type Tls = { key: Buffer; cert: Buffer; ca: Buffer; port: number };
// `speech`, `listener` and `music` are optional, so the server runs (and tests run) without Piper, whisper or Spotify.
export type Options = {
  dist: string; port: number; host?: string; statusEveryMs?: number; healthRoot?: string; deck?: boolean; midi?: 'on' | 'off' | MidiLibrary; tls?: Tls;
  speech?: Speech; listener?: Listener; music?: Music; spotify?: Spotify; musicEveryMs?: number;
  // The Pi's database; without one (in most tests) nothing survives a restart.
  store?: Store;
  // The Pi helper: Wi-Fi band, power chip and shutdown, reached over a Unix socket outside the container.
  helper?: Helper;
  // Build mode on the laptop: answers a page request first and returns true when it did, so
  // pages are served by development servers that reload on every edit. Never set on the Pi.
  live?: (request: IncomingMessage, response: ServerResponse) => Promise<boolean>;
  // The family's drawings, photo and voice takes in the data folder; without it the games use their own.
  familyArt?: FamilyArt;
  // Where Linux lists USB devices; tests and other computers leave it out.
  usbRoot?: string;
  // Multiplies each preflight step's length; tests run it fast.
  preflightPace?: number;
  // Whether a start from the waiting screen runs the preflight first; the lab can still run it.
  preflight?: 'on' | 'off';
  // How the server reaches the printer and scanner; tests pass pretend ones.
  paperFetch?: typeof fetch;
};
export type Running = { server: Server; port: number; securePort: number | undefined; close: () => Promise<void> };

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.ogg': 'audio/ogg', '.wav': 'audio/wav',
  '.ico': 'image/x-icon', '.wasm': 'application/wasm',
};
// Where each built folder is served. The TV's games live under /tv/games/; /tv/ itself opens the chosen game.
const MOUNTS: [string, string][] = [
  ['/director/', 'director'], ['/phone/', 'phone'], [WELCOME_PATH, 'welcome'], [LAB_PATH, 'lab'],
  ...GAMES.map(game => [GAME_PATHS[game], game] as [string, string]),
];
const FOLDERS = new Set(MOUNTS.map(([prefix]) => prefix.slice(0, -1)).filter(Boolean));

async function serveStatic(dist: string, request: IncomingMessage, response: ServerResponse) {
  const url = new URL(request.url ?? '/', 'http://localhost');
  if (FOLDERS.has(url.pathname)) return redirect(response, `${url.pathname}/`);
  const mount = MOUNTS.find(([prefix]) => url.pathname.startsWith(prefix));
  if (!mount) return send(response, 404, 'Not found');
  const [prefix, folder] = mount;
  const root = path.resolve(dist, folder);
  let relative: string;
  try { relative = decodeURIComponent(url.pathname.slice(prefix.length)); } catch { return send(response, 400, 'Bad request'); }
  const file = path.resolve(root, relative.endsWith('/') || relative === '' ? `${relative}index.html` : relative);
  if (!file.startsWith(root + path.sep)) return send(response, 404, 'Not found');
  // The director is a single-page app: its routes (such as /director/setup) get its index page.
  const route = folder === 'director' && path.extname(file) === '' ? path.join(root, 'index.html') : undefined;
  try {
    if (route && !(await stat(file).then(found => found.isFile(), () => false))) return sendFile(request, response, route);
    if (!(await stat(file)).isFile()) return send(response, 404, 'Not found');
    await sendFile(request, response, file, FRAMED.has(url.pathname) ? { 'Content-Security-Policy': "frame-ancestors 'self'" } : {});
  } catch {
    send(response, 404, 'Not found');
  }
}

async function sendFile(request: IncomingMessage, response: ServerResponse, file: string, extra: Record<string, string> = {}) {
  const body = await readFile(file);
  response.writeHead(200, { ...HEADERS, ...extra, 'Content-Type': TYPES[path.extname(file)] ?? 'application/octet-stream' });
  response.end(request.method === 'HEAD' ? undefined : body);
}

// Pages may not be shown inside another site's frame, except the flow bench's phone, which its own page frames.
const FRAMED = new Set(['/director/flow/phone.html']);
const HEADERS = { 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "frame-ancestors 'none'" };
function send(response: ServerResponse, status: number, text: string) {
  response.writeHead(status, { ...HEADERS, 'Content-Type': 'text/plain; charset=utf-8' });
  response.end(text);
}
function sendAudio(request: IncomingMessage, response: ServerResponse, audio: Audio | undefined) {
  if (!audio) return send(response, 404, 'No voice available');
  response.writeHead(200, { ...HEADERS, 'Content-Type': audio.type, 'Content-Length': audio.body.length });
  response.end(request.method === 'HEAD' ? undefined : audio.body);
}
function sendJson(response: ServerResponse, status: number, body: unknown) {
  response.writeHead(status, { ...HEADERS, 'Content-Type': 'application/json; charset=utf-8' });
  response.end(JSON.stringify(body));
}
async function readBody(request: IncomingMessage, limit: number): Promise<Buffer | undefined> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request) {
    size += (chunk as Buffer).length;
    if (size > limit) return undefined;
    chunks.push(chunk as Buffer);
  }
  return Buffer.concat(chunks);
}
// Permanent unless it depends on the session, such as /tv opening the chosen game.
function redirect(response: ServerResponse, location: string, kind: 'permanent' | 'for-now' = 'permanent') {
  response.writeHead(kind === 'permanent' ? 308 : 307, { ...HEADERS, Location: location });
  response.end();
}

function hosts(): string[] {
  const addresses = Object.values(networkInterfaces()).flat()
    .filter(item => item && item.family === 'IPv4' && !item.internal).map(item => item!.address);
  // mDNS names are the short hostname plus .local, whatever domain the OS reports.
  return [`${hostname().split('.')[0]}.local`, ...addresses];
}
export const directorUrls = (port: number): string[] => hosts().map(host => `http://${host}:${port}/director/`);
export const phoneUrls = (port: number | undefined): string[] => port === undefined ? [] : hosts().map(host => `https://${host}:${port}/phone/`);

// Anyone on the home network may direct, but a web page from elsewhere must not drive the TV through a visitor's browser.
export function sameOrigin(request: IncomingMessage): boolean {
  const origin = request.headers.origin;
  if (!origin) return true;
  try { return new URL(origin).host === request.headers.host; } catch { return false; }
}

// A TV report older than this means the TV page is closed or stuck.
const TV_STALE_SECONDS = 10;

// What was last recognised stays this long for the director's microphone check, then is forgotten.
const HEARD_SECONDS = 60;
// Only the Pi and the TV are required; a family starts with those and adds what it has.
export const STARTING_INVENTORY: Inventory = { items: [{ kind: 'tv', count: 1, note: '' }, { kind: 'pi', count: 1, note: '' }], places: [] };
// How a printer or scanner is, for the activity log: its state and what needs attention.
const paperWords = (device: PaperDevice | null) => (device ? [device.state, device.notes.join(', ')].filter(Boolean).join(': ') : null);

export async function startServer({
  dist, port, host, statusEveryMs = 2000, healthRoot = '/', deck: useDeck = false, midi: useMidi = 'off', tls, speech, listener, music, spotify, musicEveryMs = 10_000, store, helper,
  preflightPace = 1, preflight: preflightAtStart = 'on', familyArt, usbRoot, paperFetch, live,
}: Options): Promise<Running> {
  // Built-in worlds first, then the family's own (checked again, as anything read back from storage is).
  function allWorlds(): World[] {
    const saved = (store?.get('worlds') ?? []).flatMap(item => { const world = checkWorld(item); return world ? [world] : []; });
    return [...BUILT_IN_WORLDS, ...saved.filter(world => !BUILT_IN_WORLDS.some(builtIn => builtIn.id === world.id))];
  }
  let session: Session = restoreSession(store?.get('family'), allWorlds());
  let tv: { status: TvStatus; at: number } | undefined;
  let view: CockpitView | undefined;
  let deck: Deck | undefined;
  let midi: Midi | undefined;
  // The family's printer and scanner, if any; without them this only waits.
  const paper = createPaper({
    store, helper, familyArt, fetcher: paperFetch,
    onChange: () => pushStatus(), note: entry => note(entry),
  });
  let heard: { text: string; at: number } | undefined;
  // What each phone or panel said it is. Other clients (the TV, directors) get the health reports.
  const profile = tls ? mobileConfig(tls.ca) : undefined;
  const devices = new Map<WebSocket, { device: 'phone'; seat: Seat } | { device: 'panel' }>();
  // Who is directing from each director that said so; only names on the people list count.
  const directing = new Map<WebSocket, string>();
  const directors = () => [...new Set([...directing.values()].flatMap(name => session.people.find(person => person.name.toLowerCase() === name.toLowerCase())?.name ?? []))];
  // The TV posts a push-to-talk recording; only the recognised text comes back and goes to the director.
  async function listen(request: IncomingMessage, response: ServerResponse) {
    if (!sameOrigin(request)) return send(response, 403, 'Forbidden');
    if (!listener) return send(response, 503, 'Speech recognition is not available');
    const wav = await readBody(request, MAX_RECORDING_BYTES);
    if (!wav) return send(response, 413, 'Recording too long');
    try {
      const text = await listener.transcribe(wav, session.language);
      heard = { text, at: Date.now() };
      note({ kind: 'voice', message: 'Push-to-talk: speech recognised' });
      broadcast(JSON.stringify({ type: 'heard', text } satisfies ServerMessage));
      sendJson(response, 200, { text });
    } catch {
      send(response, 503, 'Speech recognition failed');
    }
  }
  // Spotify's login comes back to the Pi's HTTPS port (Spotify only allows https, or http on the same
  // computer), at the name the director was opened with; then the browser returns to the setup page.
  const hostname = (request: IncomingMessage) => {
    try { return new URL(`http://${request.headers.host ?? 'localhost'}`).hostname; } catch { return 'localhost'; }
  };
  const spotifyRedirect = (request: IncomingMessage) => `https://${hostname(request)}:${securePort}/setup/spotify/callback`;
  const backToSetup = (request: IncomingMessage, response: ServerResponse, result: string) =>
    redirect(response, `http://${hostname(request)}:${actualPort}/director/setup?${new URLSearchParams({ spotify: result })}`);
  async function spotifyCallback(request: IncomingMessage, response: ServerResponse, url: URL) {
    const state = url.searchParams.get('state'), code = url.searchParams.get('code');
    if (!spotify || !state || !code) return backToSetup(request, response, url.searchParams.get('error') ?? 'cancelled');
    try {
      await spotify.finishLogin(state, code);
      note({ kind: 'setup', message: 'Spotify linked' });
      backToSetup(request, response, 'linked');
      void music?.refresh().then(pushStatus);
    } catch (caught) {
      const reason = caught instanceof Error ? caught.message : 'failed';
      note({ kind: 'setup', message: `Spotify link failed: ${reason}` });
      backToSetup(request, response, reason);
    }
  }
  // A page drawn by the director or a game, as a PNG (or a JPEG), goes to the family's printer.
  async function printPage(request: IncomingMessage, response: ServerResponse, name: string) {
    if (!sameOrigin(request)) return send(response, 403, 'Forbidden');
    const page = await readBody(request, MAX_PAGE_BYTES);
    if (!page) return send(response, 413, 'The page is too large');
    if (!isPng(page) && (page[0] !== 0xff || page[1] !== 0xd8)) return send(response, 400, 'Pages are sent as PNG or JPEG');
    const printed = await paper.print(page, name.replace(/[\p{C}]+/gu, ' ').slice(0, 80) || 'Machine Room');
    pushStatus();
    return printed.ok ? send(response, 200, 'Printing') : send(response, 503, printed.reason);
  }
  // The setup page uploads and removes the family's files; the games read them.
  async function familyFile(request: IncomingMessage, response: ServerResponse, name: string) {
    if (!familyArt) return send(response, 404, 'Not found');
    if (request.method === 'GET' || request.method === 'HEAD') {
      if (name === 'sounds.json') return sendJson(response, 200, takeListing(await familyArt.list()));
      const body = await familyArt.read(name);
      if (!body) return send(response, 404, 'Not found');
      response.writeHead(200, { ...HEADERS, 'Content-Type': TYPES[path.extname(name)] ?? 'application/octet-stream' });
      return response.end(request.method === 'HEAD' ? undefined : body);
    }
    if (!sameOrigin(request)) return send(response, 403, 'Forbidden');
    if (request.method === 'PUT') {
      const body = await readBody(request, MAX_PICTURE_BYTES);
      if (!body) return send(response, 413, 'Too large');
      if (!(await familyArt.write(name, body))) return send(response, 400, 'Not a file the games use');
      note({ kind: 'setup', message: `Family art: ${name} saved` });
    } else if (request.method === 'DELETE') {
      if (!(await familyArt.remove(name))) return send(response, 404, 'Not found');
      note({ kind: 'setup', message: `Family art: ${name} removed` });
    } else {
      return send(response, 405, 'Method not allowed');
    }
    send(response, 200, 'Saved');
    pushStatus();
  }
  const handle = (request: IncomingMessage, response: ServerResponse) => {
    const url = new URL(request.url ?? '/', 'http://localhost');
    const pathname = url.pathname;
    if (pathname === '/setup/spotify/login' && request.method === 'GET') {
      const clientId = store?.get('spotify')?.clientId;
      if (!spotify || !clientId || securePort === undefined) return backToSetup(request, response, 'Save the client ID first; Spotify also needs the HTTPS certificate.');
      return redirect(response, spotify.loginUrl(clientId, spotifyRedirect(request)));
    }
    if (pathname === '/setup/spotify/callback' && request.method === 'GET') return void spotifyCallback(request, response, url);
    if (request.method === 'POST' && pathname === '/voice/listen') return void listen(request, response);
    if (request.method === 'POST' && pathname === '/paper/print') return void printPage(request, response, url.searchParams.get('name') ?? 'Machine Room');
    if (request.method === 'GET' && pathname === '/paper/scan.jpg') {
      const scan = paper.pending();
      if (!scan) return send(response, 404, 'No scan waiting');
      response.writeHead(200, { ...HEADERS, 'Content-Type': 'image/jpeg', 'Cache-Control': 'no-store' });
      return response.end(Buffer.from(scan));
    }
    if (pathname.startsWith(`${FAMILY_ART_PATH}/`)) {
      let name: string;
      try { name = decodeURIComponent(pathname.slice(FAMILY_ART_PATH.length + 1)); } catch { return send(response, 400, 'Bad request'); }
      return void familyFile(request, response, name).catch(() => send(response, 500, 'Could not read or write the file'));
    }
    if (request.method !== 'GET' && request.method !== 'HEAD') return send(response, 405, 'Method not allowed');
    if (pathname.startsWith('/voice/phrase/')) {
      // The lab asks for a language and voice of its own; everything else speaks with the family's settings.
      const asked = { language: url.searchParams.get('language'), engine: url.searchParams.get('engine') };
      const language = isLanguage(asked.language) ? asked.language : session.language;
      const engine = asked.engine === 'piper' || asked.engine === 'elevenlabs' ? asked.engine : session.voice.engine;
      return void (speech?.phrase(pathname.slice('/voice/phrase/'.length), engine, language) ?? Promise.resolve(undefined))
        .then(audio => sendAudio(request, response, audio));
    }
    if (pathname === '/voice/say') {
      return void (speech?.say(url.searchParams.get('text') ?? '', session.language) ?? Promise.resolve(undefined)).then(audio => sendAudio(request, response, audio));
    }
    if (profile && pathname === '/ca.mobileconfig') {
      response.writeHead(200, { ...HEADERS, 'Content-Type': 'application/x-apple-aspen-config' });
      return response.end(request.method === 'HEAD' ? undefined : profile);
    }
    if (tls && pathname === '/ca.crt') {
      // Served inline: iOS Safari offers to install a profile for this type, but saves attachments as plain files.
      response.writeHead(200, { ...HEADERS, 'Content-Type': 'application/x-x509-ca-cert' });
      return response.end(request.method === 'HEAD' ? undefined : tls.ca);
    }
    // The TV's address opens whichever game the director chose; the bare address is the TV too. Kiosks set up
    // before the TV moved under /tv/ wait for /index.html before opening the browser, so that leads there as well.
    if (pathname === '/' || pathname === '/index.html') return redirect(response, `${TV_PATH}/`, 'for-now');
    if (pathname === TV_PATH || pathname === `${TV_PATH}/`) return redirect(response, session.lab ? LAB_PATH : session.welcome === 'showing' ? WELCOME_PATH : GAME_PATHS[session.game], 'for-now');
    void (live?.(request, response).catch(() => false) ?? Promise.resolve(false)).then(served => served || serveStatic(dist, request, response));
  };
  const server = createServer(handle);
  const secure = tls ? createSecureServer({ key: tls.key, cert: tls.cert }, handle) : undefined;
  // Commands are small; the largest is a camera's connection description for the live picture (up to 20 000 characters).
  const sockets = new WebSocketServer({ noServer: true, maxPayload: 32 * 1024 });
  const message = (): string => JSON.stringify({
    type: 'session', session: { ...session, world: localised(session.world, session.language) }, directorUrls: directorUrls(actualPort), phoneUrls: phoneUrls(securePort),
    kit: sentKit(),
  } satisfies ServerMessage);
  const broadcast = (text: string, to: (client: WebSocket) => boolean = () => true) => {
    for (const client of sockets.clients) if (client.readyState === client.OPEN && to(client)) client.send(text);
  };
  const watchers = (client: WebSocket) => !devices.has(client);
  // Sockets that have reported as the TV page, so the rest of the watchers are parents at a director.
  const tvSockets = new WeakSet<WebSocket>();
  // What is connected right now, by kind of device.
  // Built-in plans first, then the family's own (checked again, as anything read back from storage is).
  function allPlans(): GamePlan[] {
    const saved = (store?.get('plans') ?? []).flatMap(item => { const plan = checkPlan(item); return plan ? [plan] : []; });
    return [...BUILT_IN_PLANS, ...saved.filter(plan => !BUILT_IN_PLANS.some(builtIn => builtIn.id === plan.id))];
  }
  function connected(): Connected {
    const now: Connected = { pi: 1 };
    const add = (kind: keyof Connected, amount = 1) => { if (amount > 0) now[kind] = (now[kind] ?? 0) + amount; };
    if (tv && (Date.now() - tv.at) / 1000 < TV_STALE_SECONDS) {
      add('tv');
      for (const name of tv.status.controllers) add(/dualsense|wireless controller/i.test(name) ? 'dualsense' : 'gamepad');
    }
    const known = [...devices.values()];
    add('phone', known.filter(item => item.device === 'phone').length);
    add('pico-panel', known.filter(item => item.device === 'panel').length);
    if (deck?.status()) add('stream-deck');
    if (midi?.status()) add('music-keyboard');
    if (paper.status().printer && paper.status().printer?.state !== 'unreachable') add('printer');
    if (paper.status().scanner && paper.status().scanner?.state !== 'unreachable') add('scanner');
    if (music?.status().spotify === 'ready' && music.status().device) add('wiim');
    add('parent', [...sockets.clients].filter(client => watchers(client) && !tvSockets.has(client)).length);
    return now;
  }
  // The repairer's one device for each kind of repair (app/devices/binding.ts).
  const kit = () => cockpitKit(bindCockpit(store?.get('inventory') ?? STARTING_INVENTORY, connected(), session.plan?.game === 'cockpit' ? session.plan.parameters.faults : undefined));
  // The cast the screens were last told about.
  let lastKit = '';
  const sentKit = () => { const now = kit(); lastKit = JSON.stringify(now); return now; };
  // Devices come and go without a command, so the screens hear about a new cast when it changes.
  function refreshKit() {
    if (JSON.stringify(kit()) === lastKit) return;
    broadcast(message());
    deck?.render();
  }
  // A phone or panel says what it is when it joins; any other socket is a parent at a director.
  const sourceOf = (from: WebSocket | undefined): DeviceKind => {
    const known = from ? devices.get(from) : undefined;
    return known?.device === 'phone' ? 'phone' : known?.device === 'panel' ? 'pico-panel' : 'parent';
  };
  async function status(): Promise<string> {
    const age = tv ? (Date.now() - tv.at) / 1000 : null;
    const known = [...devices.values()];
    const current: Status = {
      health: withHelper(await readHealth(healthRoot)),
      tv: tv && age !== null && age < TV_STALE_SECONDS ? tv.status : null,
      tvSeenSecondsAgo: age === null ? null : Math.round(age),
      deck: deck?.status() ?? null,
      midi: midi?.status() ?? null,
      paper: paper.status(),
      devices: {
        phones: known.flatMap(item => (item.device === 'phone' ? [item.seat] : [])),
        panels: known.filter(item => item.device === 'panel').length,
        directors: directors(),
      },
      voice: {
        ...(speech?.status() ?? { piper: 'missing', elevenlabs: 'not-set-up' }),
        whisper: listener?.status() ?? 'missing',
        heard: heardRecently(),
      },
      music: music?.status() ?? {
        spotify: 'not-set-up', device: null, error: null, playing: null, volume: null, songs: { kept: [], banned: [] }, found: [],
      },
      setup: setupStatus(),
      familyArt: { files: (await familyArt?.list()) ?? [] },
      usb: usbRoot ? await readUsb(tv && age !== null && age < TV_STALE_SECONDS ? tv.status.controllers : [], usbRoot) : [],
      inventory: { ...(store?.get('inventory') ?? STARTING_INVENTORY), connected: connected() },
      plans: allPlans(),
      worlds: allWorlds().map(world => summary(localised(world, session.language))),
      preflight: preflightReport,
    };
    return JSON.stringify({ type: 'status', status: current } satisfies ServerMessage);
  }
  function setupStatus(): Status['setup'] {
    const eleven = store?.get('elevenlabs');
    const spot = store?.get('spotify');
    return {
      elevenlabs: { key: eleven ? 'saved' : 'missing', keyEnding: eleven ? eleven.apiKey.slice(-4) : null, voiceId: eleven?.voiceId ?? null, model: eleven?.model ?? DEFAULT_ELEVENLABS_MODEL },
      spotify: { clientId: spot?.clientId ?? null, linked: spot?.refreshToken ? 'linked' : 'not-linked', deviceName: spot?.deviceName ?? DEFAULT_DEVICE },
    };
  }
  // Setup changes are saved straight away and shown on every director.
  function setup(command: Extract<Command, { type: `setup-${string}` }>) {
    if (!store) return;
    switch (command.type) {
      case 'setup-elevenlabs': {
        const apiKey = command.apiKey ?? store.get('elevenlabs')?.apiKey;
        if (!apiKey) return;
        store.set('elevenlabs', { apiKey, voiceId: command.voiceId, model: command.model });
        // Make the new voice's sentences ahead of play.
        void speech?.warm('elevenlabs').then(pushStatus);
        break;
      }
      case 'setup-elevenlabs-forget': store.delete('elevenlabs'); break;
      case 'setup-spotify': {
        const saved = store.get('spotify');
        // A different app needs a new login.
        const refreshToken = saved?.clientId === command.clientId ? saved.refreshToken : null;
        store.set('spotify', { clientId: command.clientId, deviceName: command.deviceName, refreshToken });
        break;
      }
      case 'setup-spotify-forget': if (spotify) spotify.forget(); else store.delete('spotify'); break;
    }
    pushStatus();
  }
  // The Wi-Fi band is only visible outside the container, so the Pi helper is asked now and then.
  let band: WifiBand | null = null;
  async function refreshBand() {
    if (!helper || !(await helper.available())) return;
    const reply = await helper.run('wifi');
    band = reply.ok ? parseBand(reply.output) : null;
  }
  // So is the power chip; it changes faster, so it is asked more often, and only while a director is watching.
  let power: Health['power'] = null;
  async function refreshPower() {
    if (!helper || !(await helper.available())) return;
    const reply = await helper.run('power');
    power = reply.ok ? parsePmic(reply.output) : null;
  }
  const withHelper = (health: Health): Health => ({ ...health, power, wifi: health.wifi ? { ...health.wifi, band } : null });
  function heardRecently() {
    if (!heard) return null;
    const secondsAgo = Math.round((Date.now() - heard.at) / 1000);
    if (secondsAgo > HEARD_SECONDS) { heard = undefined; return null; }
    return { text: heard.text, secondsAgo };
  }
  const pushStatus = () => void status().then(text => broadcast(text, watchers));
  // Writes to the activity log and shows the entry on any open setup page.
  function note({ kind, message }: Note, detail?: string) {
    if (!store) return;
    const entry = store.log(kind, message, detail);
    broadcast(JSON.stringify({ type: 'activity', entries: [entry], mode: 'new' } satisfies ServerMessage), watchers);
  }
  function snapshot(): Snapshot {
    const age = tv ? (Date.now() - tv.at) / 1000 : Infinity;
    const voice = speech?.status() ?? { piper: 'missing' as const, elevenlabs: 'not-set-up' as const };
    const musicNow = music?.status();
    return {
      tv: tv && age < TV_STALE_SECONDS ? tv.status.game : null, deck: deck?.status()?.model ?? null, midi: midi?.status()?.name ?? null,
      piper: voice.piper, elevenlabs: voice.elevenlabs, whisper: listener?.status() ?? 'missing',
      spotify: musicNow?.spotify ?? 'not-set-up', spotifyError: musicNow?.error ?? null,
      printer: paperWords(paper.status().printer), scanner: paperWords(paper.status().scanner),
    };
  }
  let seen: Snapshot | undefined;
  // Hardware and services coming and going are noticed every few seconds, whether or not anyone watches.
  function noticeChanges() {
    const now = snapshot();
    if (seen) for (const change of describeChanges(seen, now)) note(change);
    seen = now;
  }
  // The preflight: the server runs the two steps; each screen and device shows its own part from the session.
  let preflightTimer: ReturnType<typeof setTimeout> | undefined;
  let preflightTicker: ReturnType<typeof setInterval> | undefined;
  let preflightReport: PreflightReport | null = null;
  let stepStartedAt = 0;
  const speakerPlaying = () => Boolean(music?.status().playing && music.status().playing?.paused === false);
  const preflightParts = () => planPreflight(connected(), music?.status().spotify === 'ready' && music.status().device ? 'ready' : 'absent');
  function beginPreflight() {
    const preflight = startPreflight(preflightParts());
    // Spotify can take a while, so the music is asked for now and plays on into the round.
    if (session.music.auto === 'on') startMusic();
    apply({ type: 'preflight-set', preflight });
    enterStep();
  }
  // The speaker answers whenever the song starts, which can be after the other devices have shown their part.
  function checkSpeaker() {
    if (session.preflight?.results.speaker === 'silent' && speakerPlaying()) apply({ type: 'preflight-ack', part: 'speaker' });
  }
  function enterStep() {
    const preflight = session.preflight;
    if (!preflight) return;
    stepStartedAt = Date.now();
    clearInterval(preflightTicker);
    // The Stream Deck's keys light one after another, so the deck is redrawn through the preflight.
    if (currentPart(preflight) === 'together' && preflight.parts.includes('stream-deck') && deck?.status()) apply({ type: 'preflight-ack', part: 'stream-deck' });
    // The music keyboard plays a rising chime, which a keyboard with its own sound makes heard.
    if (currentPart(preflight) === 'together' && preflight.parts.includes('music-keyboard') && midi?.status()) {
      midi.chime();
      apply({ type: 'preflight-ack', part: 'music-keyboard' });
    }
    preflightTicker = setInterval(() => { deck?.render(); checkSpeaker(); }, 120);
    deck?.render();
    preflightTimer = setTimeout(() => {
      const now = session.preflight;
      if (!now) return;
      checkSpeaker();
      if (now.step + 1 >= now.steps.length) return endPreflight('finished');
      apply({ type: 'preflight-set', preflight: { ...session.preflight!, step: now.step + 1 } });
      enterStep();
    }, preflight.steps[preflight.step].ms * preflightPace);
  }
  function endPreflight(ended: PreflightReport['ended']) {
    clearTimeout(preflightTimer);
    clearInterval(preflightTicker);
    if (session.preflight) {
      preflightReport = { at: new Date().toISOString(), ended, results: session.preflight.results };
      const results = Object.values(preflightReport.results);
      note({ kind: 'game', message: `Preflight ${ended}: ${results.filter(result => result === 'answered').length} of ${results.length} devices answered` });
    }
    apply({ type: 'preflight-done' });
    pushStatus();
  }

  // Music commands call Spotify, then show the result on the dashboard.
  // The world's kept songs play, unless something is already playing.
  function startMusic() {
    if (!music || music.status().spotify === 'not-set-up') return;
    if (music.status().playing?.paused !== false) withMusic(m => m.playKept().then(() => {}));
  }
  const withMusic = (work: (music: Music) => Promise<void>) => {
    if (music) void work(music).then(() => music.refresh()).then(pushStatus);
  };
  const relay = (input: Extract<ServerMessage, { type: 'cockpit-input' }>['input']) => {
    if (session.game === 'cockpit') broadcast(JSON.stringify({ type: 'cockpit-input', input } satisfies ServerMessage));
  };
  // What the Pi knows of the room when a Dev lab button is pressed (app/server/src/lab-ack.ts).
  function labRoom(): Room {
    const known = [...devices.values()];
    return {
      lab: session.lab ? 'open' : 'closed', tv: tv && (Date.now() - tv.at) / 1000 < TV_STALE_SECONDS ? 'seen' : 'not-seen',
      phones: known.filter(item => item.device === 'phone').length, panels: known.filter(item => item.device === 'panel').length,
      deck: deck?.status() ?? null, midi: midi?.status() ?? null, spotify: music?.status().spotify ?? 'not-set-up', paper: paper.status(),
    };
  }
  // The lab: what devices do goes to the TV and the Dev lab page as it happens.
  let parentAskedAt = 0;
  let picturePhone: WebSocket | undefined;
  // Madscan's searcher phone that offered its camera last.
  let searchPhone: WebSocket | undefined;
  // The cockpit engineer's phone that offered its camera last.
  let engineerPhone: WebSocket | undefined;
  // Each phone camera reports several times a second; the log keeps a reading only when it changes.
  const lastSeen = new Map<string, string>();
  function labEvent(event: LabEvent) {
    broadcast(JSON.stringify({ type: 'lab-event', event, at: Date.now() } satisfies ServerMessage), watchers);
    const described = describeLabEvent(event);
    if (!described) return;
    if (event.source === 'phone' && event.report.kind !== 'delay') {
      const seat = event.seat ?? 'unknown';
      if (lastSeen.get(seat) === described.message) return;
      lastSeen.set(seat, described.message);
    }
    note(described);
  }
  // How long Spotify takes to answer a play, and to say the speaker is playing. Hearing it can take longer still.
  const SPEAKER_WAIT_MS = 10_000;
  const SPEAKER_POLL_MS = 250;
  async function timeSpeaker() {
    if (!music || music.status().spotify === 'not-set-up') return labEvent({ source: 'speaker', step: 'not-set-up', ms: 0 });
    if (music.status().playing?.paused === false) {
      await music.pause();
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
    const asked = Date.now();
    await music.resume();
    labEvent({ source: 'speaker', step: 'answered', ms: Date.now() - asked });
    while (Date.now() - asked < SPEAKER_WAIT_MS) {
      await music.refresh();
      if (music.status().playing?.paused === false) {
        pushStatus();
        return labEvent({ source: 'speaker', step: 'playing', ms: Date.now() - asked });
      }
      await new Promise(resolve => setTimeout(resolve, SPEAKER_POLL_MS));
    }
    labEvent({ source: 'speaker', step: 'gave-up', ms: Date.now() - asked });
  }
  // `source` names a device the server drives itself (the deck, the music keyboard); sockets say who they are.
  function apply(command: Command, from?: WebSocket, source?: DeviceKind) {
    switch (command.type) {
      case 'tv-status': tv = { status: command.status, at: Date.now() }; if (from) tvSockets.add(from); return refreshKit();
      case 'plan-activate': {
        const plan = allPlans().find(item => item.id === command.id);
        if (!plan) return;
        if (session.game !== plan.game) apply({ type: 'select-game', game: plan.game });
        const { id, title, game, parameters, checklist } = plan;
        apply({ type: 'plan-set', plan: { id, title, game, parameters, checklist } });
        return;
      }
      case 'plan-save': {
        if (!store) return;
        const others = (store.get('plans') ?? []).filter(item => item.id !== command.plan.id);
        store.set('plans', [...others, command.plan].slice(-50));
        note(describeCommand(command, session, session)!);
        return pushStatus();
      }
      case 'plan-delete': {
        if (!store) return;
        store.set('plans', (store.get('plans') ?? []).filter(item => item.id !== command.id));
        if (session.plan?.id === command.id) apply({ type: 'plan-clear' });
        note(describeCommand(command, session, session)!);
        return pushStatus();
      }
      case 'world-activate': {
        const world = allWorlds().find(item => item.id === command.id);
        if (world) apply({ type: 'world-set', world });
        return;
      }
      case 'world-save': {
        if (!store) return;
        const others = (store.get('worlds') ?? []).filter(item => item.id !== command.world.id);
        store.set('worlds', [...others, command.world].slice(-30));
        note(describeCommand(command, session, session)!);
        // Changing the active world shows straight away.
        if (session.world.id === command.world.id) apply({ type: 'world-set', world: command.world });
        return pushStatus();
      }
      case 'world-delete': {
        if (!store) return;
        store.set('worlds', (store.get('worlds') ?? []).filter(item => item.id !== command.id));
        if (session.world.id === command.id) apply({ type: 'world-set', world: BUILT_IN_WORLDS[0] });
        note(describeCommand(command, session, session)!);
        return pushStatus();
      }
      case 'midi-chime': return midi?.chime();
      case 'midi-sound': midi?.setSound(command.sound); return;
      case 'midi-forget': midi?.forget(); return;
      case 'paper-choose': if (!paper.choose(command.kind, command.url, command.name)) note({ kind: 'setup', message: `That ${command.kind} address is not a home address` }); return pushStatus();
      case 'paper-find': return void paper.find();
      case 'paper-check': return void paper.check();
      case 'paper-scan': return void paper.scan();
      case 'paper-scan-keep': return void paper.keep();
      case 'paper-scan-discard': return paper.discard();
      case 'inventory-set':
        store?.set('inventory', command.inventory);
        note(describeCommand(command, session, session)!);
        pushStatus();
        return refreshKit();
      case 'hello':
        if (from && !devices.has(from)) note({ kind: 'device', message: command.device === 'phone' ? `Phone joined (${command.seat} seat)` : 'Pico panel connected' });
        if (from) devices.set(from, command);
        deck?.render();
        return refreshKit();
      case 'director-who':
        if (from && command.person) directing.set(from, command.person);
        else if (from) directing.delete(from);
        return pushStatus();
      case 'activity-request':
        if (from && store) from.send(JSON.stringify({ type: 'activity', entries: store.activity(200), mode: 'all' } satisfies ServerMessage));
        return;
      // In the lab the panel's buttons are only shown on the TV; they repair nothing.
      case 'cockpit-repair':
        if (session.lab && from && devices.get(from)?.device === 'panel' && command.action.kind === 'tighten') return labEvent({ source: 'pico-panel', colour: command.action.colour });
        if (!accepts(kit(), command.action.kind, source ?? sourceOf(from))) return;
        return relay({ kind: 'repair', action: command.action });
      case 'lab-phone-report': {
        if (!session.lab) return;
        const known = from ? devices.get(from) : undefined;
        const event: LabEvent = { source: 'phone', seat: known?.device === 'phone' ? known.seat : null, report: command.report };
        // A ping comes straight back to the phone that sent it, which times the trip.
        if (command.report.kind === 'ping') return void from?.send(JSON.stringify({ type: 'lab-event', event, at: Date.now() } satisfies ServerMessage));
        return labEvent(event);
      }
      // The live picture's connection details pass between the TV and the one phone that offered its camera last.
      case 'lab-picture-signal': {
        if (session.lab?.experiment !== 'live-picture' || !from) return;
        const message = JSON.stringify({ type: 'lab-event', event: { source: 'live-picture', signal: command.signal }, at: Date.now() } satisfies ServerMessage);
        if (tvSockets.has(from)) {
          if (picturePhone?.readyState === picturePhone?.OPEN) picturePhone?.send(message);
          return;
        }
        if (devices.get(from)?.device !== 'phone') return;
        if (command.signal.kind === 'offer') picturePhone = from;
        if (from === picturePhone) broadcast(message, client => tvSockets.has(client));
        return;
      }
      // Madscan's live picture: only during a round, and only between the
      // searcher's phone and the TV. The Pi passes on how the two find each other and never sees the picture.
      case 'madscan-signal': {
        if (!from || session.game !== 'madscan' || session.phase !== 'playing' || session.lab) return;
        const message = JSON.stringify({ type: 'madscan-signal', signal: command.signal } satisfies ServerMessage);
        if (tvSockets.has(from)) {
          if (searchPhone?.readyState === searchPhone?.OPEN) searchPhone?.send(message);
          return;
        }
        const known = devices.get(from);
        if (known?.device !== 'phone' || known.seat !== session.madscan.searcher) return;
        if (command.signal.kind === 'offer') searchPhone = from;
        if (from === searchPhone) broadcast(message, client => tvSockets.has(client));
        return;
      }
      // The setup page's Power panel: a director (not a phone, panel or the TV) turns the Pi off through the helper.
      case 'pi-shutdown': {
        if (!from || devices.has(from) || tvSockets.has(from)) return;
        return void (helper?.available() ?? Promise.resolve(false)).then(ready => {
          if (!ready || !helper) return note({ kind: 'system', message: 'Shut down asked, but the Pi helper is not installed' });
          note({ kind: 'system', message: 'The Pi is shutting down (asked on the setup page)' });
          return void helper.run('shutdown');
        });
      }
      // The cockpit's camera jobs show the engineer's camera on the TV, the same way: only during a round, and only
      // between the engineer's phone (the seat that is not flying) and the TV.
      case 'cockpit-signal': {
        if (!from || session.game !== 'cockpit' || session.phase !== 'playing' || session.lab) return;
        const message = JSON.stringify({ type: 'cockpit-signal', signal: command.signal } satisfies ServerMessage);
        if (tvSockets.has(from)) {
          if (engineerPhone?.readyState === engineerPhone?.OPEN) engineerPhone?.send(message);
          return;
        }
        const known = devices.get(from);
        if (known?.device !== 'phone' || known.seat === session.cockpit.pilot) return;
        if (command.signal.kind === 'offer') engineerPhone = from;
        if (from === engineerPhone) broadcast(message, client => tvSockets.has(client));
        return;
      }
      // The TV's own account of what it did, passed on to the Dev lab page.
      case 'lab-tv-note': if (session.lab && from && tvSockets.has(from)) labEvent({ source: 'tv', text: command.text }); return;
      case 'lab-midi-note': if (session.lab) midi?.play(command.note); return;
      case 'lab-midi-chime': if (session.lab) midi?.chime(); return;
      case 'lab-speaker-time': if (session.lab) void timeSpeaker(); return;
      case 'lab-preflight':
        if (!session.lab) return;
        if (session.phase === 'waiting') return beginPreflight();
        if (session.phase === 'preflight') return endPreflight('skipped');
        return;
      case 'lab-parent-ask': parentAskedAt = Date.now(); break;
      case 'lab-parent-answer': {
        const ask = session.lab?.ask;
        if (!ask || ask.answer !== 'waiting') return;
        labEvent({ source: 'parent', ask: { ...ask, answer: command.answer }, ms: Date.now() - parentAskedAt });
        break;
      }
      case 'cockpit-feedback': return relay({ kind: 'feedback', feeling: command.feeling });
      case 'cockpit-horn': return relay({ kind: 'horn' });
      case 'cockpit-steer': return relay({ kind: 'steer', x: command.x, y: command.y });
      case 'cockpit-view':
        view = command.view;
        // The phones, the panel and directors (who may stand in for the repairer) see the engine; the TV made it.
        broadcast(JSON.stringify({ type: 'cockpit-view', view } satisfies ServerMessage), client => !tvSockets.has(client));
        return;
      case 'music-resume': return withMusic(m => m.resume());
      case 'music-pause': return withMusic(m => m.pause());
      case 'music-volume': return withMusic(m => m.volume(command.percent));
      case 'music-keep-current': {
        const song = music?.keepCurrent(command.mood);
        if (song) note({ kind: 'music', message: `Song kept for ${session.world.name}: ${song.title}` });
        return pushStatus();
      }
      case 'music-ban-current': return withMusic(async m => {
        const song = await m.banCurrent();
        if (song) note({ kind: 'music', message: `Song banned in ${session.world.name}: ${song.title}` });
      });
      case 'music-search': return withMusic(m => m.search(command.query));
      case 'music-keep': music?.keep(command.song); note(describeCommand(command, session, session)!); return pushStatus();
      case 'music-forget': music?.forget(command.uri, command.list); return pushStatus();
      // A start from the waiting screen runs the preflight first when one is due; a start during it skips the rest.
      // Whoever presses start (the Live page, the TV, the deck) wants a round, so the lab closes first.
      case 'start':
        if (session.lab) apply({ type: 'lab-close' });
        if (preflightAtStart === 'on' && session.phase === 'waiting' && preflightNeed(preflightReport, preflightParts(), Date.now()) === 'due') return beginPreflight();
        if (session.phase === 'preflight') return endPreflight('skipped');
        // Each round starts with music for its game and world.
        if (session.music.auto === 'on') startMusic();
        break;
      case 'stop': if (session.music.auto === 'on' && session.phase !== 'waiting') withMusic(m => m.pause()); break;
      case 'preflight-ack':
        if (session.preflight) apply({ type: 'preflight-set', preflight: answer(session.preflight, command.part) });
        return;
      case 'setup-elevenlabs':
      case 'setup-elevenlabs-forget':
      case 'setup-spotify':
      case 'setup-spotify-forget': {
        const said = describeCommand(command, session, session);
        if (said && store) note(said);
        return setup(command);
      }
    }
    const next = applyCommand(session, command);
    if (next === session) return;
    if (next.phase !== 'preflight') { clearTimeout(preflightTimer); clearInterval(preflightTicker); }
    if (next.game !== session.game) view = undefined;
    const said = describeCommand(command, session, next);
    const before = session;
    session = next;
    if (said) note(said);
    store?.set('family', familyOf(session));
    broadcast(message());
    deck?.render();
  }
  // The deck turns into the repairer's colour panel when nothing better is here to pick colours with.
  const deckIsColourPanel = () => kit().tighten === 'stream-deck';
  deck = useDeck ? await startDeck({ session: () => session, colourPanel: deckIsColourPanel, apply: command => apply(command, undefined, 'stream-deck'), stepMs: () => Date.now() - stepStartedAt, onChange: () => void status().then(text => broadcast(text, watchers)), onLabPress: key => labEvent({ source: 'stream-deck', key }) }) : undefined;
  const profiles: Profiles = {
    get: name => { const saved = store?.get('midi.profiles')?.[name]; return saved === undefined ? undefined : checkProfile(saved); },
    set: (name, profile) => store?.set('midi.profiles', { ...store.get('midi.profiles'), [name]: profile }),
  };
  midi = useMidi === 'off' ? undefined : await startMidi({
    session: () => session, apply: command => apply(command, undefined, 'music-keyboard'), profiles, library: useMidi === 'on' ? undefined : useMidi, onChange: () => void status().then(text => broadcast(text, watchers)),
    onLab: bytes => labEvent({ source: 'music-keyboard', bytes }),
  });
  // Health is read only while someone is watching.
  note({ kind: 'system', message: 'Server started' });
  const watcher = setInterval(() => { noticeChanges(); refreshKit(); }, 5000);
  const ticker = setInterval(() => { if ([...sockets.clients].some(watchers)) pushStatus(); }, statusEveryMs);
  // What the WiiM is playing, asked of Spotify only while a director is watching.
  void refreshBand();
  void refreshPower();
  const bandTicker = setInterval(() => void refreshBand(), 60_000);
  const powerTicker = setInterval(() => { if ([...sockets.clients].some(watchers)) void refreshPower(); }, 10_000);
  const musicTicker = setInterval(() => { if (music && [...sockets.clients].some(watchers)) void music.refresh(); }, musicEveryMs);
  const upgrade = (request: IncomingMessage, socket: Duplex, head: Buffer) => {
    if (new URL(request.url ?? '/', 'http://localhost').pathname !== SOCKET_PATH || !sameOrigin(request)) {
      socket.end('HTTP/1.1 403 Forbidden\r\n\r\n');
      return;
    }
    sockets.handleUpgrade(request, socket, head, client => sockets.emit('connection', client));
  };
  server.on('upgrade', upgrade);
  secure?.on('upgrade', upgrade);
  sockets.on('connection', (client: WebSocket) => {
    // A message over the limit, or a broken connection, closes that socket only.
    client.on('error', () => client.terminate());
    client.send(message());
    void status().then(text => { if (watchers(client) && client.readyState === client.OPEN) client.send(text); });
    if (view) client.send(JSON.stringify({ type: 'cockpit-view', view } satisfies ServerMessage));
    client.on('message', data => {
      let raw: unknown;
      try { raw = JSON.parse(String(data)); } catch { return; }
      const command = parseCommand(raw);
      if (!command) return;
      // Measured before the command, so opening the lab still counts as a lab button and closing it as well.
      const room = labRoom();
      apply(command, client);
      const ack = labAck(command, room) ?? roomAck(command, room);
      if (ack) labEvent({ source: 'dev-lab', ...ack });
    });
    client.on('close', () => {
      const known = devices.get(client);
      if (known) note({ kind: 'device', message: known.device === 'phone' ? `Phone left (${known.seat} seat)` : 'Pico panel disconnected' });
      devices.delete(client);
      if (directing.delete(client)) pushStatus();
      deck?.render();
      refreshKit();
    });
  });
  await new Promise<void>(resolve => server.listen(port, host, resolve));
  const address = server.address();
  const actualPort = typeof address === 'object' && address ? address.port : port;
  let securePort: number | undefined;
  if (secure && tls) {
    await new Promise<void>(resolve => secure.listen(tls.port, host, resolve));
    const secureAddress = secure.address();
    securePort = typeof secureAddress === 'object' && secureAddress ? secureAddress.port : tls.port;
  }
  return {
    server, port: actualPort, securePort,
    close: () => new Promise(resolve => {
      clearInterval(ticker);
      clearInterval(musicTicker);
      clearInterval(bandTicker);
      clearInterval(powerTicker);
      clearInterval(watcher);
      void deck?.close();
      midi?.close();
      paper.stop();
      for (const client of sockets.clients) client.terminate();
      sockets.close();
      secure?.close();
      server.close(() => resolve());
    }),
  };
}
