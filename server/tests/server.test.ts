import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { once } from 'node:events';
import { WebSocket } from 'ws';
import { startServer } from '../src/server.ts';

async function fixture() {
  const dist = await mkdtemp(path.join(tmpdir(), 'machine-room-'));
  await mkdir(path.join(dist, 'platformer'));
  await mkdir(path.join(dist, 'director'));
  await writeFile(path.join(dist, 'platformer/index.html'), 'game');
  await writeFile(path.join(dist, 'director/index.html'), 'director');
  await writeFile(path.join(dist, 'secret.txt'), 'outside');
  const running = await startServer({ dist, port: 0, host: '127.0.0.1' });
  return { running, cleanup: async () => { await running.close(); await rm(dist, { recursive: true }); } };
}

function nextMessage(socket: WebSocket) {
  return once(socket, 'message').then(([data]) => JSON.parse(String(data)));
}

async function connect(port: number, origin?: string) {
  const socket = new WebSocket(`ws://127.0.0.1:${port}/socket`, origin ? { origin } : {});
  const first = nextMessage(socket);
  await once(socket, 'open');
  return { socket, first: await first };
}

test('serves the game at the root and the director under /director/', async () => {
  const { running, cleanup } = await fixture();

  const game = await fetch(`http://127.0.0.1:${running.port}/`);
  const director = await fetch(`http://127.0.0.1:${running.port}/director/`);

  assert.equal(await game.text(), 'game');
  assert.equal(await director.text(), 'director');
  await cleanup();
});

test('does not serve files outside the built folders', async () => {
  const { running, cleanup } = await fixture();

  const escaped = await fetch(`http://127.0.0.1:${running.port}/%2e%2e/secret.txt`);
  const posted = await fetch(`http://127.0.0.1:${running.port}/`, { method: 'POST' });

  assert.equal(escaped.status, 404);
  assert.equal(posted.status, 405);
  await cleanup();
});

test('a director start reaches the TV with the names', async () => {
  const { running, cleanup } = await fixture();
  const tv = await connect(running.port);
  const director = await connect(running.port);

  const renamed = nextMessage(tv.socket);
  director.socket.send(JSON.stringify({ type: 'rename', slot: 0, name: 'Ada' }));
  await renamed;
  const started = nextMessage(tv.socket);
  director.socket.send(JSON.stringify({ type: 'start' }));
  const message = await started;

  assert.equal(tv.first.session.phase, 'waiting');
  assert.ok(tv.first.directorUrls.every((url: string) => url.endsWith(`:${running.port}/director/`)));
  assert.deepEqual(message.session, { phase: 'playing', round: 1, names: ['Ada', '', '', ''] });
  tv.socket.close(); director.socket.close();
  await cleanup();
});

test('a page from another site cannot open the socket', async () => {
  const { running, cleanup } = await fixture();
  const socket = new WebSocket(`ws://127.0.0.1:${running.port}/socket`, { origin: 'http://example.com' });

  const [error] = await once(socket, 'error');

  assert.match(String(error), /403/);
  await cleanup();
});
