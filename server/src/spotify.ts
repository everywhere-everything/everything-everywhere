// Spotify Web API: plays the family's playlists on the WiiM Pro through Spotify Connect. The login token
// comes from scripts/spotify/login.mjs and lives in the Pi's data folder; Spotify may hand out a new one
// on any refresh, which is saved straight back.
import { readFile, rename, writeFile } from 'node:fs/promises';
import type { EngineState, Playlist } from '../../shared/protocol.ts';

export type SpotifyLogin = { clientId: string; refreshToken: string };
export type PlayerState = { title: string; artist: string; paused: boolean; volume: number | null; device: string | null } | null;
export type Spotify = {
  status: () => { spotify: EngineState; error: string | null };
  play: (uri: string | null) => Promise<void>;
  pause: () => Promise<void>;
  volume: (percent: number) => Promise<void>;
  player: () => Promise<PlayerState>;
  playlists: () => Promise<Playlist[]>;
  device: () => Promise<{ id: string; name: string; active: boolean }>;
};

const API = 'https://api.spotify.com/v1';
const TOKEN_URL = 'https://accounts.spotify.com/api/token';
export const PLAYLIST_URI = /^spotify:playlist:[A-Za-z0-9]{10,40}$/;

export class SpotifyError extends Error {}

export async function readLogin(file: string): Promise<SpotifyLogin | undefined> {
  try {
    const login = JSON.parse(await readFile(file, 'utf8'));
    return typeof login.clientId === 'string' && typeof login.refreshToken === 'string' ? login : undefined;
  } catch {
    return undefined;
  }
}

// `deviceName` matches the start of the Spotify Connect name, case-insensitively ("WiiM" matches "WiiM Pro-1A2B").
export function createSpotify({ file, deviceName = 'WiiM', fetch: fetcher = fetch }: { file: string; deviceName?: string; fetch?: typeof fetch }): Spotify {
  let login: SpotifyLogin | undefined;
  const loading = readLogin(file).then(found => { login = found; });
  let access: { token: string; until: number } | undefined;
  let error: string | null = null;

  async function token(): Promise<string> {
    if (access && Date.now() < access.until) return access.token;
    await loading;
    if (!login) throw new SpotifyError('Spotify is not set up: run scripts/spotify/login.mjs on the Mac, then deploy.');
    const response = await fetcher(TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: login.refreshToken, client_id: login.clientId }),
    });
    if (!response.ok) throw new SpotifyError(`Spotify refused the login (${response.status}); run the login script again.`);
    const body = await response.json() as { access_token: string; expires_in: number; refresh_token?: string };
    access = { token: body.access_token, until: Date.now() + (body.expires_in - 60) * 1000 };
    if (body.refresh_token && body.refresh_token !== login.refreshToken) {
      login = { ...login, refreshToken: body.refresh_token };
      await writeFile(`${file}.part`, JSON.stringify(login), { mode: 0o600 });
      await rename(`${file}.part`, file);
    }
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
    const result = await api<{ devices: { id: string; name: string; is_active: boolean }[] }>('GET', '/me/player/devices');
    const found = result?.devices.find(item => item.name.toLowerCase().startsWith(deviceName.toLowerCase()));
    if (!found) throw new SpotifyError(`Spotify cannot see the ${deviceName}. Play something on it from the Spotify app once, then try again.`);
    return { id: found.id, name: found.name, active: found.is_active };
  });

  return {
    status: () => ({ spotify: !login ? 'not-set-up' : error ? 'failing' : 'ready', error }),
    device,
    play: tracked(async (uri: string | null) => {
      const target = await device();
      // Spotify only plays on a device once it is the active one.
      if (!target.active) await api('PUT', '/me/player', { device_ids: [target.id], play: false });
      await api('PUT', `/me/player/play?device_id=${encodeURIComponent(target.id)}`, uri ? { context_uri: uri } : undefined);
    }),
    pause: tracked(async () => { await api('PUT', '/me/player/pause'); }),
    volume: tracked(async (percent: number) => {
      await api('PUT', `/me/player/volume?volume_percent=${Math.round(Math.max(0, Math.min(100, percent)))}`);
    }),
    player: tracked(async () => {
      const state = await api<{ is_playing: boolean; item?: { name: string; artists?: { name: string }[] }; device?: { name: string; volume_percent: number | null } }>('GET', '/me/player');
      if (!state?.item) return null;
      return {
        title: state.item.name, artist: state.item.artists?.map(artist => artist.name).join(', ') ?? '',
        paused: !state.is_playing, volume: state.device?.volume_percent ?? null, device: state.device?.name ?? null,
      };
    }),
    playlists: tracked(async () => {
      const result = await api<{ items: { name: string; uri: string }[] }>('GET', '/me/playlists?limit=50');
      return (result?.items ?? []).filter(item => PLAYLIST_URI.test(item.uri)).map(item => ({ name: item.name, uri: item.uri }));
    }),
  };
}
