// The art director: turns a brief from the storyteller (or from the parent, through the gamekeeper chat)
// into a look for the TV and a playlist from the family's own. It never draws new pictures: the look is
// drawn over each game's picture-book scene, so the children's drawings and the style stay.
import { GAME_TITLES, LIGHTS, LOOK_WEATHERS, TIMES_OF_DAY } from '../../../shared/protocol.ts';
import type { ArtDirection, Game, Look, Playlist } from '../../../shared/protocol.ts';
import type { Store } from '../store.ts';
import { pickProvider } from './budget.ts';
import type { Provider } from './provider.ts';

const VOLUMES = [20, 35, 50, 65] as const;

export const ART_SYSTEM = `You are the art director of the Machine Room, a family game room with picture-book games on the TV \
(loose ink lines, watercolour washes, warm paper). A storyteller (or a parent) gives you a short brief for a scene. You choose:
- the look drawn over the game's own scene: time of day (usual keeps the game as it is), weather and light. Keep it subtle and \
readable for young children; "usual, clear, neutral" is often right.
- a short chapter title card, in Dutch, or "" for none.
- music: one playlist from the family's own list that fits the mood, or "none", and a gentle volume.
Never pick something scary or harsh. Explain your choice in a few words of English for the parent.`;

function schema(game: Game, playlists: Playlist[]) {
  return {
    type: 'object', additionalProperties: false, required: ['timeOfDay', 'weather', 'light', 'title', 'playlist', 'volume', 'why'],
    properties: {
      timeOfDay: { type: 'string', enum: [...TIMES_OF_DAY] },
      weather: { type: 'string', enum: [...LOOK_WEATHERS[game]] },
      light: { type: 'string', enum: [...LIGHTS] },
      title: { type: 'string', description: 'Title card text in Dutch, at most 40 characters, or "".' },
      playlist: { type: 'string', enum: ['none', ...playlists.map(item => item.name)] },
      volume: { type: 'integer', enum: [...VOLUMES] },
      why: { type: 'string' },
    },
  };
}

export type ArtDirector = { direct: (brief: { game: Game; brief: string; title?: string }) => Promise<ArtDirection | undefined> };

export function createArtDirector({ store, providers, playlists, note }: {
  store: Store; providers: { claude: Provider; openai: Provider };
  // The family's own playlists, when Spotify is linked.
  playlists: () => Playlist[];
  note: (message: string) => void;
}): ArtDirector {
  return {
    async direct({ game, brief, title }) {
      const pick = pickProvider(store, providers);
      if ('refusal' in pick) return undefined;
      const lists = playlists().slice(0, 40);
      const prompt = `Game: ${GAME_TITLES[game]}.${title ? ` Chapter: "${title}".` : ''}
Brief: ${brief.slice(0, 400)}
Family playlists: ${lists.length ? lists.map(item => `"${item.name}"`).join(', ') : 'none (choose "none")'}`;
      try {
        const result = await pick.provider.json({ layer: 1, system: ART_SYSTEM, prompt, schema: schema(game, lists), name: `art-${game}`, purpose: 'story' });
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
        const playlist = lists.find(item => item.name === value.playlist) ?? null;
        const volume = VOLUMES.find(item => item === value.volume) ?? null;
        return { look, playlist, volume: playlist ? volume : null, why: String(value.why ?? '').slice(0, 160) };
      } catch (error) {
        note(`Art director could not decide: ${error instanceof Error ? error.message : error}`);
        return undefined;
      }
    },
  };
}
