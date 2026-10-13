// The music side of the director: which playlist goes with which game (saved in the Pi's database),
// and what the WiiM is playing, refreshed only while a director is watching.
import { GAMES } from '../../shared/protocol.ts';
import type { Game, MusicStatus, Playlist } from '../../shared/protocol.ts';
import { PLAYLIST_URI, type PlayerState, type Spotify } from './spotify.ts';
import type { Store } from './store.ts';

export type Music = {
  status: () => MusicStatus;
  refresh: (playlists?: 'reload') => Promise<void>;
  assign: (game: Game, uri: string | null) => Promise<void>;
  // Starts the game's playlist, if it has one.
  startRound: (game: Game) => Promise<void>;
  play: (uri: string | null) => Promise<void>;
  pause: () => Promise<void>;
  volume: (percent: number) => Promise<void>;
};

type Assignments = Partial<Record<Game, string>>;

function readAssignments(store: Store): Assignments {
  const raw = store.get('music.assignments') ?? {};
  return Object.fromEntries(GAMES.flatMap(game => (typeof raw[game] === 'string' && PLAYLIST_URI.test(raw[game]) ? [[game, raw[game]]] : [])));
}

export function createMusic({ spotify, store }: { spotify: Spotify | undefined; store: Store }): Music {
  let assignments = readAssignments(store);
  let playlists: Playlist[] = [];
  let player: PlayerState = null;
  let device: string | null = null;

  // Errors are already recorded by the Spotify client for the dashboard; a failed refresh keeps the last state.
  const quietly = async (work: () => Promise<void>) => { try { await work(); } catch { /* shown as the Spotify error */ } };

  async function refresh(reload?: 'reload') {
    if (!spotify) return;
    await quietly(async () => {
      player = await spotify.player();
      device = player?.device ?? device;
    });
    if (reload || playlists.length === 0) await quietly(async () => { playlists = await spotify.playlists(); });
  }

  return {
    status: () => ({
      ...(spotify ? spotify.status() : { spotify: 'not-set-up' as const, error: null }),
      device, playing: player && { title: player.title, artist: player.artist, paused: player.paused },
      volume: player?.volume ?? null, playlists, assignments,
    }),
    refresh,
    async assign(game, uri) {
      const next = { ...assignments };
      if (uri && PLAYLIST_URI.test(uri)) next[game] = uri; else delete next[game];
      assignments = next;
      store.set('music.assignments', assignments);
    },
    async startRound(game) {
      const uri = assignments[game];
      if (spotify && uri) await quietly(() => spotify.play(uri));
    },
    play: async uri => { if (spotify) await quietly(() => spotify.play(uri)); },
    pause: async () => { if (spotify) await quietly(() => spotify.pause()); },
    volume: async percent => { if (spotify) await quietly(() => spotify.volume(percent)); },
  };
}
