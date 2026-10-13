// Music for the games: the gamekeeper's art director names songs for a mood, and this finds them on Spotify
// and plays them on the family's speaker. Each world keeps the songs the family chose for it and the ones
// never to play there (saved in the Pi's database). Explicit tracks are never played.
import { MAX_BANNED_SONGS, MAX_KEPT_SONGS, TRACK_URI } from '../../shared/protocol.ts';
import type { MusicStatus, Song, WorldSongs } from '../../shared/protocol.ts';
import type { PlayerState, Spotify, Track } from './spotify.ts';
import type { Store } from './store.ts';

// Enough for a chapter or a round; Spotify plays them in order.
export const MAX_SONGS_AT_ONCE = 5;

export type Music = {
  status: () => MusicStatus;
  refresh: () => Promise<void>;
  // Looks the songs up and plays the ones it finds; returns what it plays.
  playSongs: (songs: { title: string; artist: string }[]) => Promise<Song[]>;
  // Why the last playSongs played nothing, or null.
  problem: () => string | null;
  // Without a gamekeeper: the active world's own songs, shuffled.
  playKept: () => Promise<Song[]>;
  resume: () => Promise<void>;
  pause: () => Promise<void>;
  volume: (percent: number) => Promise<void>;
  keepCurrent: (mood: string) => Song | undefined;
  banCurrent: () => Promise<Song | undefined>;
  search: (query: string) => Promise<void>;
  keep: (song: Song) => void;
  forget: (uri: string, list: keyof WorldSongs) => void;
  songs: () => WorldSongs;
};

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

export function readSongs(store: Store, world: string): WorldSongs {
  const raw = store.get('world.songs')?.[world];
  const valid = (list: unknown, max: number) => (Array.isArray(list) ? list : [])
    .filter((song): song is Song => typeof song?.uri === 'string' && TRACK_URI.test(song.uri) && typeof song.title === 'string')
    .slice(-max);
  return { kept: valid(raw?.kept, MAX_KEPT_SONGS), banned: valid(raw?.banned, MAX_BANNED_SONGS) };
}

export function createMusic({ spotify, store, world }: { spotify: Spotify | undefined; store: Store; world: () => string }): Music {
  let player: PlayerState = null;
  let device: string | null = null;
  let found: Song[] = [];
  let problem: string | null = null;

  // Errors are already recorded by the Spotify client for the dashboard; a failed call keeps the last state.
  const quietly = async <T>(work: () => Promise<T>): Promise<T | undefined> => { try { return await work(); } catch { return undefined; } };
  const songs = () => readSongs(store, world());
  function save(next: WorldSongs) {
    store.set('world.songs', { ...store.get('world.songs'), [world()]: { kept: next.kept.slice(-MAX_KEPT_SONGS), banned: next.banned.slice(-MAX_BANNED_SONGS) } });
  }
  const banned = (track: { uri: string; title: string; artist: string }) =>
    songs().banned.some(song => song.uri === track.uri || (same(song.title, track.title) && same(song.artist, track.artist)));
  const playable = (track: Track) => !track.explicit && !banned(track);
  const asSong = (track: Track, mood = ''): Song => ({ uri: track.uri, title: track.title, artist: track.artist, mood });

  async function find(wanted: { title: string; artist: string }): Promise<Song | undefined> {
    const name = `"${wanted.title}"${wanted.artist ? ` by ${wanted.artist}` : ''}`;
    const kept = songs().kept.find(song => same(song.title, wanted.title) && (!wanted.artist || same(song.artist, wanted.artist)));
    if (kept) return kept;
    const query = wanted.artist ? `track:${wanted.title} artist:${wanted.artist}` : wanted.title;
    let tracks: Track[];
    try {
      tracks = await spotify!.search(query);
    } catch (error) {
      problem = `the search for ${name} failed: ${error instanceof Error ? error.message : error}`;
      return undefined;
    }
    const track = tracks.find(playable);
    if (!track) problem = tracks.length ? `${name} was found but only as explicit or banned tracks` : `${name} was not found on Spotify`;
    return track && asSong(track);
  }

  async function play(list: Song[]): Promise<Song[]> {
    if (!spotify || !list.length) return [];
    try {
      await spotify.play(list.map(song => song.uri));
      return list;
    } catch (error) {
      problem = `the speaker refused to play: ${error instanceof Error ? error.message : error}`;
      return [];
    }
  }

  return {
    status: () => ({
      ...(spotify ? spotify.status() : { spotify: 'not-set-up' as const, error: null }),
      device, playing: player && { title: player.title, artist: player.artist, uri: player.uri, paused: player.paused },
      volume: player?.volume ?? null, songs: songs(), found,
    }),
    async refresh() {
      if (!spotify) return;
      const state = await quietly(() => spotify.player());
      if (state !== undefined) player = state;
      // The speaker is there if Spotify lists it, whether or not anything is playing.
      device = (await quietly(() => spotify.device()))?.name ?? null;
    },
    problem: () => problem,
    async playSongs(wanted) {
      if (!spotify) return [];
      problem = null;
      const list: Song[] = [];
      for (const item of wanted.slice(0, MAX_SONGS_AT_ONCE)) {
        const song = await find(item);
        if (song && !list.some(other => other.uri === song.uri)) list.push(song);
      }
      return play(list);
    },
    async playKept() {
      const kept = songs().kept.filter(song => !banned(song));
      const shuffled = kept.map(song => ({ song, at: Math.random() })).sort((a, b) => a.at - b.at).map(item => item.song);
      return play(shuffled.slice(0, MAX_SONGS_AT_ONCE));
    },
    resume: async () => { if (spotify) await quietly(() => spotify.play(null)); },
    pause: async () => { if (spotify) await quietly(() => spotify.pause()); },
    volume: async percent => { if (spotify) await quietly(() => spotify.volume(percent)); },
    keepCurrent(mood) {
      if (!player?.uri || !TRACK_URI.test(player.uri)) return undefined;
      const song: Song = { uri: player.uri, title: player.title, artist: player.artist, mood };
      const now = songs();
      save({ kept: [...now.kept.filter(item => item.uri !== song.uri), song], banned: now.banned.filter(item => item.uri !== song.uri) });
      return song;
    },
    async banCurrent() {
      if (!spotify || !player?.uri || !TRACK_URI.test(player.uri)) return undefined;
      const song: Song = { uri: player.uri, title: player.title, artist: player.artist, mood: '' };
      const now = songs();
      save({ kept: now.kept.filter(item => item.uri !== song.uri), banned: [...now.banned.filter(item => item.uri !== song.uri), song] });
      await quietly(() => spotify.next());
      return song;
    },
    async search(query) {
      if (!spotify) return;
      const tracks = await quietly(() => spotify.search(query)) ?? [];
      found = tracks.filter(playable).map(track => asSong(track));
    },
    keep(song) {
      const now = songs();
      save({ kept: [...now.kept.filter(item => item.uri !== song.uri), song], banned: now.banned.filter(item => item.uri !== song.uri) });
    },
    forget(uri, list) {
      const now = songs();
      save({ ...now, [list]: now[list].filter(item => item.uri !== uri) });
    },
    songs,
  };
}
