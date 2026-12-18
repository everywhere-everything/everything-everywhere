import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { WebSocket } from 'ws';
import { startServer } from '../../../app/server/src/server.ts';
import { startLive } from '../live.ts';

// A page of its own in a temporary folder, so the test never edits a real game.
function page(base: string) {
  const root = mkdtempSync(path.join(tmpdir(), 'live-'));
  writeFileSync(path.join(root, 'index.html'), '<!doctype html><script type="module" src="./main.ts"></script>');
  writeFileSync(path.join(root, 'main.ts'), 'export const speed: number = 1;\n');
  writeFileSync(path.join(root, 'vite.config.mjs'), `export default { root: ${JSON.stringify(root)}, base: ${JSON.stringify(base)}, logLevel: 'silent' };`);
  return { root, config: path.join(root, 'vite.config.mjs') };
}

test('a page is served from its development server and reloads when its code changes', async () => {
  const { root, config } = page('/tv/games/pretend/');
  const live = await startLive([config], 24790);
  const http = createServer((request, response) => void live.handle(request, response).then(served => served || response.end('not a page')));
  await new Promise<void>(resolve => http.listen(0, '127.0.0.1', resolve));
  const origin = `http://127.0.0.1:${(http.address() as { port: number }).port}`;
  try {
    const html = await (await fetch(`${origin}/tv/games/pretend/`)).text();
    assert.match(html, /\/@vite\/client/);
    assert.match(await (await fetch(`${origin}/tv/games/pretend/main.ts`)).text(), /speed = 1/);
    assert.equal(await (await fetch(`${origin}/elsewhere`)).text(), 'not a page');

    const socket = new WebSocket(`ws://127.0.0.1:${live.reloadPorts.get('/tv/games/pretend/')}`, 'vite-hmr');
    const messages: { type: string }[] = [];
    socket.on('message', data => messages.push(JSON.parse(String(data))));
    await new Promise(resolve => socket.once('open', resolve));
    await fetch(`${origin}/tv/games/pretend/main.ts`);
    writeFileSync(path.join(root, 'main.ts'), 'export const speed: number = 2;\n');
    const deadline = Date.now() + 5000;
    while (!messages.some(message => message.type === 'full-reload' || message.type === 'update') && Date.now() < deadline) await new Promise(resolve => setTimeout(resolve, 50));
    socket.close();
    assert.ok(messages.some(message => message.type === 'full-reload' || message.type === 'update'), `no reload message, got ${JSON.stringify(messages)}`);
  } finally {
    http.close();
    await live.close();
  }
});

test('the server asks the live hook before serving built files', async () => {
  const running = await startServer({
    dist: 'dist', port: 0, host: '127.0.0.1', preflight: 'off',
    live: async (request, response) => {
      if (request.url !== '/director/') return false;
      response.end('from the live hook');
      return true;
    },
  } as never);
  try {
    assert.equal(await (await fetch(`http://127.0.0.1:${running.port}/director/`)).text(), 'from the live hook');
    assert.match(await (await fetch(`http://127.0.0.1:${running.port}/director/setup`)).text(), /<!doctype html>/i);
  } finally {
    await running.close();
  }
});
