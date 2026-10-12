import { createServer, type IncomingMessage, type ServerResponse, type Server } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { networkInterfaces, hostname } from 'node:os';
import path from 'node:path';
import { WebSocketServer, type WebSocket } from 'ws';
import { SOCKET_PATH } from '../../shared/protocol.ts';
import type { Command, ServerMessage, Session, Status, TvStatus } from '../../shared/protocol.ts';
import { readHealth } from './health.ts';
import { startDeck, type Deck } from './deck.ts';
import { applyCommand, createSession, parseCommand } from './session.ts';

// `deck` looks for a Stream Deck; tests leave it off so they never touch real USB devices.
export type Options = { dist: string; port: number; host?: string; statusEveryMs?: number; healthRoot?: string; deck?: boolean };
export type Running = { server: Server; port: number; close: () => Promise<void> };

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml', '.ogg': 'audio/ogg',
  '.ico': 'image/x-icon',
};
// Longest prefix first: the director lives under the game.
const MOUNTS: [string, string][] = [['/director/', 'director'], ['/firefly/', 'firefly'], ['/', 'platformer']];

async function serveStatic(dist: string, request: IncomingMessage, response: ServerResponse) {
  const url = new URL(request.url ?? '/', 'http://localhost');
  if (url.pathname === '/director' || url.pathname === '/firefly') return redirect(response, `${url.pathname}/`);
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

export function directorUrls(port: number): string[] {
  const addresses = Object.values(networkInterfaces()).flat()
    .filter(item => item && item.family === 'IPv4' && !item.internal).map(item => item!.address);
  // mDNS names are the short hostname plus .local, whatever domain the OS reports.
  return [`${hostname().split('.')[0]}.local`, ...addresses].map(host => `http://${host}:${port}/director/`);
}

// Anyone on the home network may direct, but a web page from elsewhere must not drive the TV through a visitor's browser.
export function sameOrigin(request: IncomingMessage): boolean {
  const origin = request.headers.origin;
  if (!origin) return true;
  try { return new URL(origin).host === request.headers.host; } catch { return false; }
}

// A TV report older than this means the TV page is closed or stuck.
const TV_STALE_SECONDS = 10;

export async function startServer({ dist, port, host, statusEveryMs = 2000, healthRoot = '/', deck: useDeck = false }: Options): Promise<Running> {
  let session: Session = createSession();
  let tv: { status: TvStatus; at: number } | undefined;
  let deck: Deck | undefined;
  const server = createServer((request, response) => {
    if (request.method !== 'GET' && request.method !== 'HEAD') return send(response, 405, 'Method not allowed');
    void serveStatic(dist, request, response);
  });
  const sockets = new WebSocketServer({ noServer: true, maxPayload: 4096 });
  const message = (): string => JSON.stringify({ type: 'session', session, directorUrls: directorUrls(actualPort) } satisfies ServerMessage);
  const broadcast = (text: string) => { for (const client of sockets.clients) if (client.readyState === client.OPEN) client.send(text); };
  async function status(): Promise<string> {
    const age = tv ? (Date.now() - tv.at) / 1000 : null;
    const current: Status = {
      health: await readHealth(healthRoot),
      tv: tv && age !== null && age < TV_STALE_SECONDS ? tv.status : null,
      tvSeenSecondsAgo: age === null ? null : Math.round(age),
      deck: deck?.status() ?? null,
    };
    return JSON.stringify({ type: 'status', status: current } satisfies ServerMessage);
  }
  function apply(command: Command) {
    if (command.type === 'tv-status') { tv = { status: command.status, at: Date.now() }; return; }
    const next = applyCommand(session, command);
    if (next === session) return;
    session = next;
    broadcast(message());
    deck?.render();
  }
  deck = useDeck ? await startDeck({ session: () => session, apply, onChange: () => void status().then(broadcast) }) : undefined;
  // Health is read only while someone is watching.
  const ticker = setInterval(() => { if (sockets.clients.size) void status().then(broadcast); }, statusEveryMs);
  server.on('upgrade', (request, socket, head) => {
    if (new URL(request.url ?? '/', 'http://localhost').pathname !== SOCKET_PATH || !sameOrigin(request)) {
      socket.end('HTTP/1.1 403 Forbidden\r\n\r\n');
      return;
    }
    sockets.handleUpgrade(request, socket, head, client => sockets.emit('connection', client));
  });
  sockets.on('connection', (client: WebSocket) => {
    client.send(message());
    void status().then(text => client.send(text));
    client.on('message', data => {
      let raw: unknown;
      try { raw = JSON.parse(String(data)); } catch { return; }
      const command = parseCommand(raw);
      if (command) apply(command);
    });
  });
  await new Promise<void>(resolve => server.listen(port, host, resolve));
  const address = server.address();
  const actualPort = typeof address === 'object' && address ? address.port : port;
  return {
    server, port: actualPort,
    close: () => new Promise(resolve => {
      clearInterval(ticker);
      void deck?.close();
      for (const client of sockets.clients) client.terminate();
      sockets.close();
      server.close(() => resolve());
    }),
  };
}
