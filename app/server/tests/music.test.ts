import test from 'node:test';
import assert from 'node:assert/strict';
import { createSpotify } from '../src/spotify.ts';
import { createMusic } from '../src/music.ts';
import { openStore, type Store } from '../src/store.ts';

const CLAIR = 'spotify:track:aaaaaaaaaaaaaaaaaaaaaa';
const EXPLICIT = 'spotify:track:bbbbbbbbbbbbbbbbbbbbbb';
const OTHER = 'spotify:track:cccccccccccccccccccccc';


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
    if (route.startsWith('/search?')) {
      const query = new URLSearchParams(route.slice('/search?'.length)).get('q') ?? '';
      if (/clair/i.test(query)) return Response.json({ tracks: { items: [
        { uri: EXPLICIT, name: 'Clair de lune (remix)', explicit: true, artists: [{ name: 'Someone' }] },
        { uri: CLAIR, name: 'Clair de lune', explicit: false, artists: [{ name: 'Claude Debussy' }] },
      ] } });
      if (/other/i.test(query)) return Response.json({ tracks: { items: [{ uri: OTHER, name: 'Other', explicit: false, artists: [{ name: 'Band' }] }] } });
      return Response.json({ tracks: { items: [] } });
    }
    if (route === '/me/player') return Response.json({ is_playing: true, item: { name: 'Other', uri: OTHER, artists: [{ name: 'Band' }] }, device: { name: 'WiiM Pro-1A2B', volume_percent: 40 } });
    return new Response(null, { status: 204 });
  }) as unknown as typeof fetch;
}

function linked(): Store {
  const store = openStore(':memory:');
  store.set('spotify', { clientId: 'client', refreshToken: 'refresh', deviceName: 'WiiM' });
  return store;
}

test('playing songs moves Spotify to the speaker first when another device is active', async () => {
  const calls: string[] = [];
  const spotify = createSpotify({ store: linked(), fetch: fakeSpotify(calls) });

  await spotify.play([CLAIR]);

  assert.deepEqual(calls.slice(1), [
    'GET /me/player/devices',
    'PUT /me/player {"device_ids":["wiim"],"play":false}',
    `PUT /me/player/play?device_id=wiim {"uris":["${CLAIR}"]}`,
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

test('the songs the art director names are found on Spotify, skipping explicit tracks and songs it cannot find', async () => {
  const store = linked();
  const calls: string[] = [];
  const music = createMusic({ spotify: createSpotify({ store, fetch: fakeSpotify(calls, { active: true }) }), store, world: () => 'star-harbour' });

  const playing = await music.playSongs([{ title: 'Clair de lune', artist: 'Debussy' }, { title: 'Nothing like it', artist: 'Nobody' }]);

  assert.deepEqual(playing.map(song => song.uri), [CLAIR]);
  assert.ok(calls.includes(`PUT /me/player/play?device_id=wiim {"uris":["${CLAIR}"]}`));
});

test('when no song can be played, the reason is kept', async () => {
  const store = linked();
  const music = createMusic({ spotify: createSpotify({ store, fetch: fakeSpotify([], { active: true }) }), store, world: () => 'star-harbour' });

  const playing = await music.playSongs([{ title: 'Nothing like it', artist: 'Nobody' }]);

  assert.deepEqual(playing, []);
  assert.equal(music.problem(), '"Nothing like it" by Nobody was not found on Spotify');
});

test('a banned song never plays in its world, but still can in another', async () => {
  const store = linked();
  const music = (world: string) => createMusic({ spotify: createSpotify({ store, fetch: fakeSpotify([], { active: true }) }), store, world: () => world });
  const harbour = music('star-harbour');
  await harbour.refresh();

  await harbour.banCurrent();
  const there = await harbour.playSongs([{ title: 'Other', artist: 'Band' }]);
  const elsewhere = await music('mossbeard-wood').playSongs([{ title: 'Other', artist: 'Band' }]);

  assert.deepEqual(there, []);
  assert.deepEqual(elsewhere.map(song => song.uri), [OTHER]);
  assert.deepEqual(store.get('world.songs')?.['star-harbour'].banned.map(song => song.uri), [OTHER]);
});

test('kept songs are used before searching, and play by themselves without a gamekeeper', async () => {
  const store = linked();
  const calls: string[] = [];
  const music = createMusic({ spotify: createSpotify({ store, fetch: fakeSpotify(calls, { active: true }) }), store, world: () => 'star-harbour' });
  music.keep({ uri: OTHER, title: 'Other', artist: 'Band', mood: 'flying' });

  const chosen = await music.playSongs([{ title: 'other', artist: 'band' }]);
  const alone = await music.playKept();

  assert.deepEqual(chosen.map(song => song.mood), ['flying']);
  assert.deepEqual(alone.map(song => song.uri), [OTHER]);
  assert.equal(calls.some(call => call.includes('/search?')), false);
});

test('a search for the Worlds page leaves out explicit songs', async () => {
  const store = linked();
  const music = createMusic({ spotify: createSpotify({ store, fetch: fakeSpotify([]) }), store, world: () => 'star-harbour' });

  await music.search('clair de lune');

  assert.deepEqual(music.status().found.map(song => song.uri), [CLAIR]);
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

test('the speaker shows as connected when Spotify lists it, even with nothing playing', async () => {
  const store = linked();
  const quiet = (async (url: string) => {
    if (url.includes('/me/player/devices')) return Response.json({ devices: [{ id: 'wiim', name: 'WiiM Pro-1A2B', is_active: false }] });
    if (url.includes('/me/player')) return new Response(null, { status: 204 });
    return Response.json({ access_token: 'access', expires_in: 3600 });
  }) as unknown as typeof fetch;
  const music = createMusic({ spotify: createSpotify({ store, fetch: quiet }), store, world: () => 'star-harbour' });

  await music.refresh();

  assert.equal(music.status().device, 'WiiM Pro-1A2B');
  assert.equal(music.status().playing, null);
});

test('a failing search is reported with what Spotify said', async () => {
  const store = linked();
  const failing = (async (url: string, init?: RequestInit) => {
    if (url.includes('/search?')) return Response.json({ error: { message: 'Invalid limit' } }, { status: 400 });
    return fakeSpotify([], { active: true })(url, init);
  }) as unknown as typeof fetch;
  const music = createMusic({ spotify: createSpotify({ store, fetch: failing }), store, world: () => 'star-harbour' });

  await music.playSongs([{ title: 'Rise', artist: 'Hans Zimmer' }]);

  assert.equal(music.problem(), 'the search for "Rise" by Hans Zimmer failed: Spotify: Invalid limit');
});
