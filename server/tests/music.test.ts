import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createSpotify } from '../src/spotify.ts';
import { createMusic } from '../src/music.ts';

const PLAYLIST = 'spotify:playlist:37i9dQZF1DX0XUsuxWHRQd';

async function folder(t: test.TestContext) {
  const dir = await mkdtemp(path.join(tmpdir(), 'machine-room-music-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  return dir;
}

// A pretend Spotify: answers the token endpoint and the player endpoints, and records each call.
function fakeSpotify(calls: string[], { active = false, rotate = false } = {}) {
  return (async (url: string, init: RequestInit = {}) => {
    const method = init.method ?? 'GET';
    const route = url.replace('https://api.spotify.com/v1', '');
    calls.push(`${method} ${route}${init.body && !(init.body instanceof URLSearchParams) ? ` ${init.body}` : ''}`);
    if (url.startsWith('https://accounts.spotify.com')) {
      return Response.json({ access_token: 'access', expires_in: 3600, ...(rotate ? { refresh_token: 'new-refresh' } : {}) });
    }
    if (route === '/me/player/devices') return Response.json({ devices: [{ id: 'wiim', name: 'WiiM Pro-1A2B', is_active: active }, { id: 'phone', name: 'iPhone', is_active: true }] });
    if (route === '/me/playlists?limit=50') return Response.json({ items: [{ name: 'Ruimte', uri: PLAYLIST }, { name: 'Odd', uri: 'spotify:album:x' }] });
    return new Response(null, { status: 204 });
  }) as unknown as typeof fetch;
}

async function login(dir: string) {
  const file = path.join(dir, 'spotify.json');
  await writeFile(file, JSON.stringify({ clientId: 'client', refreshToken: 'refresh' }));
  return file;
}

test('playing a playlist moves Spotify to the WiiM first when another device is active', async t => {
  const calls: string[] = [];
  const spotify = createSpotify({ file: await login(await folder(t)), fetch: fakeSpotify(calls) });

  await spotify.play(PLAYLIST);

  assert.deepEqual(calls.slice(1), [
    'GET /me/player/devices',
    'PUT /me/player {"device_ids":["wiim"],"play":false}',
    `PUT /me/player/play?device_id=wiim {"context_uri":"${PLAYLIST}"}`,
  ]);
});

test('a new refresh token from Spotify is saved for next time', async t => {
  const file = await login(await folder(t));
  const spotify = createSpotify({ file, fetch: fakeSpotify([], { rotate: true }) });

  await spotify.pause();

  assert.equal(JSON.parse(await readFile(file, 'utf8')).refreshToken, 'new-refresh');
});

test('without a login, Spotify reports that it is not set up', async t => {
  const spotify = createSpotify({ file: path.join(await folder(t), 'spotify.json'), fetch: fakeSpotify([]) });

  await assert.rejects(spotify.pause(), /not set up/);
  assert.equal(spotify.status().spotify, 'not-set-up');
});

test("a game's playlist is saved and starts with the round", async t => {
  const dir = await folder(t);
  const calls: string[] = [];
  const music = createMusic({ spotify: createSpotify({ file: await login(dir), fetch: fakeSpotify(calls, { active: true }) }), file: path.join(dir, 'music.json') });

  await music.assign('cockpit', PLAYLIST);
  await music.startRound('cockpit');
  await music.startRound('firefly');

  assert.deepEqual(JSON.parse(await readFile(path.join(dir, 'music.json'), 'utf8')), { cockpit: PLAYLIST });
  assert.deepEqual(calls.filter(call => call.startsWith('PUT')), [`PUT /me/player/play?device_id=wiim {"context_uri":"${PLAYLIST}"}`]);
});

test('only playlists are offered to the director', async t => {
  const dir = await folder(t);
  const music = createMusic({ spotify: createSpotify({ file: await login(dir), fetch: fakeSpotify([]) }), file: path.join(dir, 'music.json') });

  await music.refresh('reload');

  assert.deepEqual(music.status().playlists, [{ name: 'Ruimte', uri: PLAYLIST }]);
});
