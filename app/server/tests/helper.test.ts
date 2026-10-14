import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:net';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createHelper } from '../src/helper.ts';

test('the helper client sends one action and reads one reply', async t => {
  const dir = await mkdtemp(path.join(tmpdir(), 'helper-'));
  const socket = path.join(dir, 'helper.sock');
  const seen: string[] = [];
  const server = createServer(connection => connection.on('data', data => {
    seen.push(data.toString());
    connection.end(`${JSON.stringify({ ok: true, output: "temp=48.0'C" })}\n`);
  }));
  await new Promise<void>(resolve => server.listen(socket, resolve));
  t.after(async () => { server.close(); await rm(dir, { recursive: true, force: true }); });

  const reply = await createHelper(socket).run('health');

  assert.deepEqual(seen, ['{"action":"health"}\n']);
  assert.deepEqual(reply, { ok: true, output: "temp=48.0'C" });
});

test('without a helper the gamekeeper is told how to install it', async () => {
  const helper = createHelper(undefined);

  assert.equal(await helper.available(), false);
  assert.match((await helper.run('health')).output, /--setup/);
});
