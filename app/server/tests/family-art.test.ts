import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { startServer } from '../src/server.ts';
import { openFamilyArt } from '../src/family-art.ts';

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);
const OGG = new Uint8Array([0x4f, 0x67, 0x67, 0x53, 9, 9]);

async function serverWithFamilyArt() {
  const dist = await mkdtemp(path.join(tmpdir(), 'machine-room-dist-'));
  const folder = await mkdtemp(path.join(tmpdir(), 'machine-room-art-'));
  const running = await startServer({ dist, port: 0, host: '127.0.0.1', statusEveryMs: 50, familyArt: openFamilyArt(folder) });
  const url = (name: string) => `http://127.0.0.1:${running.port}/family-art/${name}`;
  return { folder, url, cleanup: async () => { await running.close(); await rm(dist, { recursive: true }); await rm(folder, { recursive: true }); } };
}

test('the setup page saves a drawing into the data folder and the games read it back', async () => {
  const { folder, url, cleanup } = await serverWithFamilyArt();

  const saved = await fetch(url('player.png'), { method: 'PUT', body: PNG });
  const served = await fetch(url('player.png'));

  assert.equal(saved.status, 200);
  assert.equal(served.headers.get('content-type'), 'image/png');
  assert.deepEqual(new Uint8Array(await served.arrayBuffer()), PNG);
  assert.deepEqual(new Uint8Array(await readFile(path.join(folder, 'player.png'))), PNG);
  await cleanup();
});

test('voice takes in the folder are listed by cue for the platformer', async () => {
  const { folder, url, cleanup } = await serverWithFamilyArt();
  await mkdir(path.join(folder, 'sounds'));
  await writeFile(path.join(folder, 'sounds/jump-1.ogg'), OGG);

  const listing = await (await fetch(url('sounds.json'))).json();

  assert.deepEqual(listing, { jump: ['/family-art/sounds/jump-1.ogg'] });
  await cleanup();
});

test('an upload with a name the games do not use, the wrong bytes or another site as origin is refused', async () => {
  const { url, cleanup } = await serverWithFamilyArt();

  const outside = await fetch(url('..%2Fmachine-room.db'), { method: 'PUT', body: PNG });
  const wrong = await fetch(url('player.png'), { method: 'PUT', body: OGG });
  const foreign = await fetch(url('player.png'), { method: 'PUT', body: PNG, headers: { Origin: 'http://example.com' } });
  const nothing = await fetch(url('player.png'));

  assert.deepEqual([outside.status, wrong.status, foreign.status, nothing.status], [400, 400, 403, 404]);
  await cleanup();
});

test('a removed drawing is gone and the game falls back to its outline', async () => {
  const { url, cleanup } = await serverWithFamilyArt();
  await fetch(url('background.png'), { method: 'PUT', body: PNG });

  const removed = await fetch(url('background.png'), { method: 'DELETE' });
  const served = await fetch(url('background.png'));

  assert.deepEqual([removed.status, served.status], [200, 404]);
  await cleanup();
});
