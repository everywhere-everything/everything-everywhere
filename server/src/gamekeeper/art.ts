// The art director: turns a brief from the storyteller (or from the parent, through the gamekeeper chat)
// into a look for the TV and the music: specific songs, which the Pi then finds on Spotify. It never draws
// new pictures: the look is drawn over each game's scene, so the children's drawings and the style stay.
import { LIGHTS, LOOK_WEATHERS, TIMES_OF_DAY } from '../../../shared/protocol.ts';
import type { ArtDirection, Game, Look, MusicChoice, WorldSongs } from '../../../shared/protocol.ts';
import { gameTitle, type World } from '../../../shared/worlds.ts';
import { MAX_SONGS_AT_ONCE } from '../music.ts';
import type { Store } from '../store.ts';
import { pickProvider } from './budget.ts';
import { SPOKEN } from './storyteller.ts';
import { DEFAULT_LANGUAGE, type Language } from '../../../shared/i18n.ts';
import type { Provider } from './provider.ts';

const VOLUMES = [20, 35, 50, 65] as const;

export const artSystem = (spoken: string) => `You are the art director of the Machine Room, a family game room with picture-book games on the TV, \
all set in the family's active world. A storyteller (or a parent) gives you a short brief for a scene. You choose:
- the look drawn over the game's own scene: time of day (usual keeps the game as it is), weather and light. Keep it subtle and \
readable for young children; "usual, clear, neutral" is often right.
- a short chapter title card, in ${spoken}, or "" for none.
- music: "keep" what is playing, "stop", or "play" with one to five real, existing songs that fit the world and the mood, \
by title and artist. Instrumental music often works best under a game: film and game scores, classical, ambient, folk. Prefer the \
family's kept songs for this world when they fit; never choose a banned one. Only songs suitable for young children. A gentle volume.
Never pick something scary or harsh. Explain your choice in a few words of English for the parent.`;

function schema(game: Game, spoken: string) {
  return {
    type: 'object', additionalProperties: false, required: ['timeOfDay', 'weather', 'light', 'title', 'music', 'songs', 'volume', 'why'],
    properties: {
      timeOfDay: { type: 'string', enum: [...TIMES_OF_DAY] },
      weather: { type: 'string', enum: [...LOOK_WEATHERS[game]] },
      light: { type: 'string', enum: [...LIGHTS] },
      title: { type: 'string', description: `Title card text in ${spoken}, at most 40 characters, or "".` },
      music: { type: 'string', enum: ['keep', 'stop', 'play'] },
      songs: {
        type: 'array', description: `For "play": one to ${MAX_SONGS_AT_ONCE} songs, in the order to play them; otherwise empty.`,
        items: { type: 'object', additionalProperties: false, required: ['title', 'artist'], properties: { title: { type: 'string' }, artist: { type: 'string' } } },
      },
      volume: { type: 'integer', enum: [...VOLUMES] },
      why: { type: 'string' },
    },
  };
}

export type ArtDirector = { direct: (brief: { game: Game; brief: string; title?: string }) => Promise<ArtDirection | undefined> };

export function createArtDirector({ store, providers, world, songs, language = () => DEFAULT_LANGUAGE, music, note }: {
  store: Store; providers: { claude: Provider; openai: Provider };
  // The active world, and the songs the family kept and banned for it.
  world: () => World; songs: () => WorldSongs; language?: () => Language;
  // Whether there is a speaker to play on (Spotify linked).
  music: () => boolean;
  note: (message: string) => void;
}): ArtDirector {
  return {
    async direct({ game, brief, title }) {
      const pick = pickProvider(store, providers);
      if ('refusal' in pick) return undefined;
      const here = world();
      const { kept, banned } = songs();
      const line = (song: { title: string; artist: string; mood?: string }) => `"${song.title}" by ${song.artist || 'unknown'}${song.mood ? ` (${song.mood})` : ''}`;
      const prompt = `World: ${here.name} (${here.theme}). ${here.lore}
Game: ${gameTitle(here, game)}.${title ? ` Chapter: "${title}".` : ''}
Brief: ${brief.slice(0, 400)}
${music() ? `Songs the family kept for this world: ${kept.slice(-40).map(line).join('; ') || 'none yet'}.
Banned here: ${banned.slice(-60).map(line).join('; ') || 'none'}.` : 'There is no speaker for music: choose "keep" and no songs.'}`;
      try {
        const result = await pick.provider.json({ layer: 1, system: artSystem(SPOKEN[language()].name), prompt, schema: schema(game, SPOKEN[language()].name), name: `art-${game}`, purpose: 'story' });
        for (const call of result.usage) store.recordUsage(call);
        const value = result.value as Record<string, unknown> | null;
        if (!value) return undefined;
        // Checked again here: a model answer is never trusted as is.
        const look: Look = {
          timeOfDay: TIMES_OF_DAY.find(item => item === value.timeOfDay) ?? 'usual',
          weather: LOOK_WEATHERS[game].find(item => item === value.weather) ?? 'clear',
          light: LIGHTS.find(item => item === value.light) ?? 'neutral',
          title: typeof value.title === 'string' && value.title.trim() ? value.title.trim().slice(0, 40) : null,
        };
        const wanted = (Array.isArray(value.songs) ? value.songs : []).slice(0, MAX_SONGS_AT_ONCE).flatMap(item => {
          const song = item as Record<string, unknown>;
          const name = typeof song?.title === 'string' ? song.title.replace(/[\p{Cc}]+/gu, ' ').trim().slice(0, 120) : '';
          return name ? [{ title: name, artist: typeof song.artist === 'string' ? song.artist.replace(/[\p{Cc}]+/gu, ' ').trim().slice(0, 120) : '' }] : [];
        });
        const choice: MusicChoice = !music() ? { action: 'keep' }
          : value.music === 'stop' ? { action: 'stop' }
          : value.music === 'play' && wanted.length ? { action: 'play', songs: wanted }
          : { action: 'keep' };
        const volume = VOLUMES.find(item => item === value.volume) ?? null;
        return { look, music: choice, volume: choice.action === 'play' ? volume : null, why: String(value.why ?? '').slice(0, 160) };
      } catch (error) {
        note(`Art director could not decide: ${error instanceof Error ? error.message : error}`);
        return undefined;
      }
    },
  };
}
