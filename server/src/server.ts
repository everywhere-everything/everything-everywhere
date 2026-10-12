import { createServer, type IncomingMessage, type ServerResponse, type Server } from 'node:http';
import { createServer as createSecureServer } from 'node:https';
import { readFile, stat } from 'node:fs/promises';
import { networkInterfaces, hostname } from 'node:os';
import path from 'node:path';
import type { Duplex } from 'node:stream';
import { WebSocketServer, type WebSocket } from 'ws';
import { SOCKET_PATH } from '../../shared/protocol.ts';
import type { CockpitView, Command, Seat, ServerMessage, Session, Status, TvStatus } from '../../shared/protocol.ts';
import { readHealth } from './health.ts';
import { mobileConfig } from './profile.ts';
import { startDeck, type Deck } from './deck.ts';
import { applyCommand, createSession, parseCommand } from './session.ts';

// `deck` looks for a Stream Deck; tests leave it off so they never touch real USB devices.
// `tls` adds an HTTPS port for the phones, whose browsers only open the camera on a secure page;
// `ca` is the public certificate phones install to trust it, offered at /ca.crt.
export type Tls = { key: Buffer; cert: Buffer; ca: Buffer; port: number };
export type Options = { dist: string; port: number; host?: string; statusEveryMs?: number; healthRoot?: string; deck?: boolean; tls?: Tls };
export type Running = { server: Server; port: number; securePort: number | undefined; close: () => Promise<void> };

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml', '.ogg': 'audio/ogg',
  '.ico': 'image/x-icon',
};
// Longest prefix first: the director lives under the game.
const MOUNTS: [string, string][] = [['/director/', 'director'], ['/firefly/', 'firefly'], ['/cockpit/', 'cockpit'], ['/phone/', 'phone'], ['/', 'platformer']];
const FOLDERS = new Set(MOUNTS.map(([prefix]) => prefix.slice(0, -1)).filter(Boolean));

async function serveStatic(dist: string, request: IncomingMessage, response: ServerResponse) {
  const url = new URL(request.url ?? '/', 'http://localhost');
  if (FOLDERS.has(url.pathname)) return redirect(response, `${url.pathname}/`);
  const [prefix, folder] = MOUNTS.find(([prefix]) => url.pathname.startsWith(prefix))!;
  const root = path.resolve(dist, folder);
  let relative: string;
  try { relative = decodeURIComponent(url.pathname.slice(prefix.length)); } catch { return send(response, 400, 'Bad request'); }
  const file = path.resolve(root, relative.endsWith('/') || relative === '' ? `${relative}index.html` : relative);
  if (!file.startsWith(root + path.sep)) return send(response, 404, 'Not found');
  try {
    if (!(await stat(file)).isFile()) return send(response, 404, 'Not found');
    const body = await readFile(file);
    response.writeHead(200, { ...HEADERS, 'Content-Type': TYPES[path.extname(file)] ?? 'application/octet-stream' });
    response.end(request.method === 'HEAD' ? undefined : body);
  } catch {
    send(response, 404, 'Not found');
  }
}

const HEADERS = { 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "frame-ancestors 'none'" };
function send(response: ServerResponse, status: number, text: string) {
  response.writeHead(status, { ...HEADERS, 'Content-Type': 'text/plain; charset=utf-8' });
  response.end(text);
}
function redirect(response: ServerResponse, location: string) {
  response.writeHead(308, { ...HEADERS, Location: location });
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

export async function startServer({ dist, port, host, statusEveryMs = 2000, healthRoot = '/', deck: useDeck = false, tls }: Options): Promise<Running> {
  let session: Session = createSession();
  let tv: { status: TvStatus; at: number } | undefined;
  let view: CockpitView | undefined;
  let deck: Deck | undefined;
  // What each phone or panel said it is. Other clients (the TV, directors) get the health reports.
  const profile = tls ? mobileConfig(tls.ca) : undefined;
  const devices = new Map<WebSocket, { device: 'phone'; seat: Seat } | { device: 'panel' }>();
  const handle = (request: IncomingMessage, response: ServerResponse) => {
    if (request.method !== 'GET' && request.method !== 'HEAD') return send(response, 405, 'Method not allowed');
    const pathname = new URL(request.url ?? '/', 'http://localhost').pathname;
    if (profile && pathname === '/ca.mobileconfig') {
      response.writeHead(200, { ...HEADERS, 'Content-Type': 'application/x-apple-aspen-config' });
      return response.end(request.method === 'HEAD' ? undefined : profile);
    }
    if (tls && pathname === '/ca.crt') {
      // Served inline: iOS Safari offers to install a profile for this type, but saves attachments as plain files.
      response.writeHead(200, { ...HEADERS, 'Content-Type': 'application/x-x509-ca-cert' });
      return response.end(request.method === 'HEAD' ? undefined : tls.ca);
    }
    void serveStatic(dist, request, response);
  };
  const server = createServer(handle);
  const secure = tls ? createSecureServer({ key: tls.key, cert: tls.cert }, handle) : undefined;
  const sockets = new WebSocketServer({ noServer: true, maxPayload: 4096 });
  const message = (): string => JSON.stringify({
    type: 'session', session, directorUrls: directorUrls(actualPort), phoneUrls: phoneUrls(securePort),
  } satisfies ServerMessage);
  const broadcast = (text: string, to: (client: WebSocket) => boolean = () => true) => {
    for (const client of sockets.clients) if (client.readyState === client.OPEN && to(client)) client.send(text);
  };
  const watchers = (client: WebSocket) => !devices.has(client);
  async function status(): Promise<string> {
    const age = tv ? (Date.now() - tv.at) / 1000 : null;
    const known = [...devices.values()];
    const current: Status = {
      health: await readHealth(healthRoot),
      tv: tv && age !== null && age < TV_STALE_SECONDS ? tv.status : null,
      tvSeenSecondsAgo: age === null ? null : Math.round(age),
      deck: deck?.status() ?? null,
      devices: {
        phones: known.flatMap(item => (item.device === 'phone' ? [item.seat] : [])),
        panels: known.filter(item => item.device === 'panel').length,
      },
    };
    return JSON.stringify({ type: 'status', status: current } satisfies ServerMessage);
  }
  const relay = (input: Extract<ServerMessage, { type: 'cockpit-input' }>['input']) => {
    if (session.game === 'cockpit') broadcast(JSON.stringify({ type: 'cockpit-input', input } satisfies ServerMessage));
  };
  function apply(command: Command, from?: WebSocket) {
    switch (command.type) {
      case 'tv-status': tv = { status: command.status, at: Date.now() }; return;
      case 'hello': if (from) devices.set(from, command); return;
      case 'cockpit-repair': return relay({ kind: 'repair', action: command.action });
      case 'cockpit-feedback': return relay({ kind: 'feedback', feeling: command.feeling });
      case 'cockpit-horn': return relay({ kind: 'horn' });
      case 'cockpit-view':
        view = command.view;
        broadcast(JSON.stringify({ type: 'cockpit-view', view } satisfies ServerMessage), client => devices.has(client));
        return;
    }
    const next = applyCommand(session, command);
    if (next === session) return;
    if (next.game !== session.game) view = undefined;
    session = next;
    broadcast(message());
    deck?.render();
  }
  deck = useDeck ? await startDeck({ session: () => session, apply, onChange: () => void status().then(text => broadcast(text, watchers)) }) : undefined;
  // Health is read only while someone is watching.
  const ticker = setInterval(() => { if ([...sockets.clients].some(watchers)) void status().then(text => broadcast(text, watchers)); }, statusEveryMs);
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
    client.send(message());
    void status().then(text => { if (watchers(client) && client.readyState === client.OPEN) client.send(text); });
    if (view) client.send(JSON.stringify({ type: 'cockpit-view', view } satisfies ServerMessage));
    client.on('message', data => {
      let raw: unknown;
      try { raw = JSON.parse(String(data)); } catch { return; }
      const command = parseCommand(raw);
      if (command) apply(command, client);
    });
    client.on('close', () => devices.delete(client));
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
      void deck?.close();
      for (const client of sockets.clients) client.terminate();
      sockets.close();
      secure?.close();
      server.close(() => resolve());
    }),
  };
}
