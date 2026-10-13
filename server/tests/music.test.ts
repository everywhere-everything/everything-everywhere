import test from 'node:test';
import assert from 'node:assert/strict';
import { createSpotify } from '../src/spotify.ts';
import { createMusic } from '../src/music.ts';
import { openStore, type Store } from '../src/store.ts';

const PLAYLIST = 'spotify:playlist:37i9dQZF1DX0XUsuxWHRQd';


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

function linked(): Store {
  const store = openStore(':memory:');
  store.set('spotify', { clientId: 'client', refreshToken: 'refresh', deviceName: 'WiiM' });
  return store;
}

test('playing a playlist moves Spotify to the WiiM first when another device is active', async () => {
  const calls: string[] = [];
  const spotify = createSpotify({ store: linked(), fetch: fakeSpotify(calls) });

  await spotify.play(PLAYLIST);

  assert.deepEqual(calls.slice(1), [
    'GET /me/player/devices',
    'PUT /me/player {"device_ids":["wiim"],"play":false}',
    `PUT /me/player/play?device_id=wiim {"context_uri":"${PLAYLIST}"}`,
  ]);
});

test('a new refresh token from Spotify is saved for next time', async () => {
  const store = linked();
  const spotify = createSpotify({ store, fetch: fakeSpotify([], { rotate: true }) });

  await spotify.pause();

  assert.equal(store.get('spotify')?.refreshToken, 'new-refresh');
});

test('without a link, Spotify reports that it is not set up', async () => {
  const spotify = createSpotify({ store: openStore(':memory:'), fetch: fakeSpotify([]) });

  await assert.rejects(spotify.pause(), /not linked/);
  assert.equal(spotify.status().spotify, 'not-set-up');
});

test("a game's playlist is saved and starts with the round", async () => {
  const store = linked();
  const calls: string[] = [];
  const music = createMusic({ spotify: createSpotify({ store, fetch: fakeSpotify(calls, { active: true }) }), store });

  await music.assign('cockpit', PLAYLIST);
  await music.startRound('cockpit');
  await music.startRound('firefly');

  assert.deepEqual(store.get('music.assignments'), { cockpit: PLAYLIST });
  assert.deepEqual(calls.filter(call => call.startsWith('PUT')), [`PUT /me/player/play?device_id=wiim {"context_uri":"${PLAYLIST}"}`]);
});

test('only playlists are offered to the director', async () => {
  const store = linked();
  const music = createMusic({ spotify: createSpotify({ store, fetch: fakeSpotify([]) }), store });

  await music.refresh('reload');

  assert.deepEqual(music.status().playlists, [{ name: 'Ruimte', uri: PLAYLIST }]);
});

test('linking Spotify sends the parent to Spotify with PKCE and saves the token that comes back', async () => {
  const store = openStore(':memory:');
  const calls: string[] = [];
  const spotify = createSpotify({ store, fetch: (async (url: string, init: RequestInit) => {
    calls.push(String(init.body));
    return Response.json({ access_token: 'a', expires_in: 3600, refresh_token: 'fresh' });
  }) as unknown as typeof fetch });

  const login = new URL(spotify.loginUrl('abcdefghijklmnop1234', 'https://192.168.1.50:8443/setup/spotify/callback'));
  await spotify.finishLogin(login.searchParams.get('state')!, 'the-code');

  assert.equal(login.searchParams.get('code_challenge_method'), 'S256');
  assert.equal(login.searchParams.get('redirect_uri'), 'https://192.168.1.50:8443/setup/spotify/callback');
  assert.match(calls[0], /grant_type=authorization_code&code=the-code&redirect_uri=.*&client_id=abcdefghijklmnop1234&code_verifier=/);
  assert.deepEqual(store.get('spotify'), { clientId: 'abcdefghijklmnop1234', refreshToken: 'fresh', deviceName: 'WiiM' });
  assert.equal(spotify.status().spotify, 'ready');
});

test('a login that was never started is refused', async () => {
  const spotify = createSpotify({ store: openStore(':memory:'), fetch: fakeSpotify([]) });

  await assert.rejects(spotify.finishLogin('made-up', 'code'), /expired/);
});
