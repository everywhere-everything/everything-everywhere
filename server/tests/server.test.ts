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
  const running = await startServer({ dist, port: 0, host: '127.0.0.1', statusEveryMs: 50 });
  return { running, cleanup: async () => { await running.close(); await rm(dist, { recursive: true }); } };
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

async function connect(port: number, origin?: string) {
  const socket = new WebSocket(`ws://127.0.0.1:${port}/socket`, origin ? { origin } : {});
  const first = nextMessage(socket);
  await once(socket, 'open');
  return { socket, first: await first };
}

test('serves the game at the root and the director under /director/', async t => {
  const { running, cleanup } = await fixture();
  t.after(cleanup);

  const game = await fetch(`http://127.0.0.1:${running.port}/`);
  const director = await fetch(`http://127.0.0.1:${running.port}/director/`);

  assert.equal(await game.text(), 'game');
  assert.equal(await director.text(), 'director');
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
  const started = nextMessage(tv.socket);
  director.socket.send(JSON.stringify({ type: 'start' }));
  const message = await started;

  assert.equal(tv.first.session.phase, 'waiting');
  assert.ok(tv.first.directorUrls.every((url: string) => url.endsWith(`:${running.port}/director/`)));
  assert.equal(message.session.phase, 'playing');
  assert.equal(message.session.round, 1);
  assert.deepEqual(message.session.names, ['Ada', '', '', '']);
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
