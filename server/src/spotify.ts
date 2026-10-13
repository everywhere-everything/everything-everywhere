// Spotify Web API: plays the songs the gamekeeper chooses on a Spotify Connect speaker (such as a WiiM). The parent links
// Spotify from the director's setup page (PKCE login, redirected back to the Pi's HTTPS port); the refresh
// token is kept in the Pi's database, and saved again whenever Spotify hands out a new one.
import { createHash, randomBytes } from 'node:crypto';
import { TRACK_URI } from '../../shared/protocol.ts';
import type { EngineState } from '../../shared/protocol.ts';
import type { Store } from './store.ts';

export type PlayerState = { title: string; artist: string; uri: string | null; paused: boolean; volume: number | null; device: string | null } | null;
export type Spotify = {
  status: () => { spotify: EngineState; error: string | null };
  // Plays these tracks in order, or resumes whatever was playing.
  play: (uris: string[] | null) => Promise<void>;
  search: (query: string) => Promise<Track[]>;
  next: () => Promise<void>;
  pause: () => Promise<void>;
  volume: (percent: number) => Promise<void>;
  player: () => Promise<PlayerState>;
  device: () => Promise<{ id: string; name: string; active: boolean }>;
  // The address to send the parent's browser to, and the end of that login when Spotify sends it back.
  loginUrl: (clientId: string, redirectUri: string) => string;
  finishLogin: (state: string, code: string) => Promise<void>;
  forget: () => void;
};

const API = 'https://api.spotify.com/v1';
const TOKEN_URL = 'https://accounts.spotify.com/api/token';
// Reading and controlling playback is all it needs; searching for songs needs no permission.
const SCOPES = 'user-read-playback-state user-modify-playback-state';
const LOGIN_MINUTES = 10;
export type Track = { uri: string; title: string; artist: string; explicit: boolean };
export const CLIENT_ID = /^[A-Za-z0-9]{16,64}$/;
export const DEFAULT_DEVICE = 'WiiM';

export class SpotifyError extends Error {}

const base64url = (buffer: Buffer) => buffer.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

// `deviceName` (from setup) matches the start of the Spotify Connect name, case-insensitively ("WiiM" matches "WiiM Pro-1A2B").
export function createSpotify({ store, fetch: fetcher = fetch }: { store: Store; fetch?: typeof fetch }): Spotify {
  let access: { token: string; until: number } | undefined;
  let error: string | null = null;
  const pending = new Map<string, { verifier: string; clientId: string; redirectUri: string; at: number }>();

  async function token(): Promise<string> {
    if (access && Date.now() < access.until) return access.token;
    const login = store.get('spotify');
    if (!login?.refreshToken) throw new SpotifyError('Spotify is not linked yet: use the setup page in the director.');
    const response = await fetcher(TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: login.refreshToken, client_id: login.clientId }),
    });
    if (!response.ok) throw new SpotifyError(`Spotify refused the login (${response.status}); link it again on the setup page.`);
    const body = await response.json() as { access_token: string; expires_in: number; refresh_token?: string };
    access = { token: body.access_token, until: Date.now() + (body.expires_in - 60) * 1000 };
    if (body.refresh_token && body.refresh_token !== login.refreshToken) store.set('spotify', { ...login, refreshToken: body.refresh_token });
    return access.token;
  }

  async function api<T>(method: string, path: string, body?: unknown): Promise<T | null> {
    const call = async () => fetcher(`${API}${path}`, {
      method,
      headers: { Authorization: `Bearer ${await token()}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    let response = await call();
    if (response.status === 401) { access = undefined; response = await call(); }
    if (!response.ok) {
      const detail = await response.json().catch(() => undefined) as { error?: { message?: string } } | undefined;
      throw new SpotifyError(`Spotify: ${detail?.error?.message ?? response.status}`);
    }
    const text = await response.text();
    return text ? JSON.parse(text) as T : null;
  }

  // Every call records whether Spotify is working, for the director's dashboard.
  const tracked = <A extends unknown[], R>(work: (...args: A) => Promise<R>) => async (...args: A): Promise<R> => {
    try {
      const result = await work(...args);
      error = null;
      return result;
    } catch (caught) {
      error = caught instanceof Error ? caught.message : String(caught);
      throw caught;
    }
  };

  const device = tracked(async () => {
    const deviceName = store.get('spotify')?.deviceName || DEFAULT_DEVICE;
    const result = await api<{ devices: { id: string; name: string; is_active: boolean }[] }>('GET', '/me/player/devices');
    const found = result?.devices.find(item => item.name.toLowerCase().startsWith(deviceName.toLowerCase()));
    if (!found) throw new SpotifyError(`Spotify cannot see the ${deviceName}. Play something on it from the Spotify app once, then try again.`);
    return { id: found.id, name: found.name, active: found.is_active };
  });

  function loginUrl(clientId: string, redirectUri: string): string {
    for (const [key, value] of pending) if (Date.now() - value.at > LOGIN_MINUTES * 60_000) pending.delete(key);
    const verifier = base64url(randomBytes(48));
    const state = base64url(randomBytes(16));
    pending.set(state, { verifier, clientId, redirectUri, at: Date.now() });
    return `https://accounts.spotify.com/authorize?${new URLSearchParams({
      client_id: clientId, response_type: 'code', redirect_uri: redirectUri, scope: SCOPES, state,
      code_challenge_method: 'S256', code_challenge: base64url(createHash('sha256').update(verifier).digest()),
    })}`;
  }

  async function finishLogin(state: string, code: string): Promise<void> {
    const login = pending.get(state);
    pending.delete(state);
    if (!login || Date.now() - login.at > LOGIN_MINUTES * 60_000) throw new SpotifyError('That Spotify login has expired; start again from the setup page.');
    const response = await fetcher(TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ grant_type: 'authorization_code', code, redirect_uri: login.redirectUri, client_id: login.clientId, code_verifier: login.verifier }),
    });
    const body = await response.json().catch(() => ({})) as { refresh_token?: string; error_description?: string };
    if (!response.ok || !body.refresh_token) throw new SpotifyError(`Spotify did not link: ${body.error_description ?? response.status}`);
    store.set('spotify', { clientId: login.clientId, refreshToken: body.refresh_token, deviceName: store.get('spotify')?.deviceName || DEFAULT_DEVICE });
    access = undefined;
    error = null;
  }

  return {
    status: () => ({ spotify: !store.get('spotify')?.refreshToken ? 'not-set-up' : error ? 'failing' : 'ready', error }),
    loginUrl,
    finishLogin,
    forget: () => { store.delete('spotify'); access = undefined; error = null; },
    device,
    play: tracked(async (uris: string[] | null) => {
      const target = await device();
      // Spotify only plays on a device once it is the active one.
      if (!target.active) await api('PUT', '/me/player', { device_ids: [target.id], play: false });
      await api('PUT', `/me/player/play?device_id=${encodeURIComponent(target.id)}`, uris?.length ? { uris } : undefined);
    }),
    search: tracked(async (query: string) => {
      type Found = { uri: string; name: string; explicit: boolean; artists?: { name: string }[] };
      const result = await api<{ tracks?: { items: Found[] } }>('GET', `/search?${new URLSearchParams({ q: query, type: 'track', limit: '10', market: 'from_token' })}`);
      return (result?.tracks?.items ?? []).filter(item => TRACK_URI.test(item.uri)).map(item => ({
        uri: item.uri, title: item.name, artist: item.artists?.map(artist => artist.name).join(', ') ?? '', explicit: item.explicit,
      }));
    }),
    pause: tracked(async () => { await api('PUT', '/me/player/pause'); }),
    next: tracked(async () => { await api('POST', '/me/player/next'); }),
    volume: tracked(async (percent: number) => {
      await api('PUT', `/me/player/volume?volume_percent=${Math.round(Math.max(0, Math.min(100, percent)))}`);
    }),
    player: tracked(async () => {
      const state = await api<{ is_playing: boolean; item?: { name: string; uri?: string; artists?: { name: string }[] }; device?: { name: string; volume_percent: number | null } }>('GET', '/me/player');
      if (!state?.item) return null;
      return {
        title: state.item.name, artist: state.item.artists?.map(artist => artist.name).join(', ') ?? '', uri: state.item.uri ?? null,
        paused: !state.is_playing, volume: state.device?.volume_percent ?? null, device: state.device?.name ?? null,
      };
    }),
  };
}
