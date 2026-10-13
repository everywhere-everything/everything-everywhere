<script setup lang="ts">
import { inject } from 'vue';
import type { Connection } from '../../shared/connection.ts';
import { gameTitle } from '../../shared/worlds.ts';
import { GAMES } from '../../shared/protocol.ts';
import type { Command, MusicSetting, MusicStatus } from '../../shared/protocol.ts';

// Which playlist goes with which game; only once Spotify is linked.
defineProps<{ setting: MusicSetting; status: MusicStatus | undefined; disabled: boolean }>();
// Games go by their names in the family's world.
const { session } = inject<Connection>('connection')!;
const title = (game: Parameters<typeof gameTitle>[1]) => gameTitle(session.value?.world, game);
const emit = defineEmits<{ send: [command: Command] }>();
</script>

<template>
  <section v-if="status && status.spotify !== 'not-set-up'" class="panel" aria-labelledby="music-setup-heading">
    <h2 id="music-setup-heading">Music for each game</h2>
    <fieldset :disabled="disabled">
      <label v-for="game in GAMES" :key="game" class="assign">
        <span>{{ title(game) }}</span>
        <select :value="status.assignments[game] ?? ''" @change="emit('send', { type: 'music-assign', game, uri: ($event.target as HTMLSelectElement).value || null })">
          <option value="">No music</option>
          <option v-for="playlist in status.playlists" :key="playlist.uri" :value="playlist.uri">{{ playlist.name }}</option>
        </select>
      </label>
      <label class="assign">
        <span>Start it with each round</span>
        <input type="checkbox" :checked="setting.auto === 'on'" @change="emit('send', { type: 'music-auto', auto: ($event.target as HTMLInputElement).checked ? 'on' : 'off' })">
      </label>
      <div class="levers"><button type="button" @click="emit('send', { type: 'music-refresh' })">Reload playlists</button></div>
    </fieldset>
  </section>
</template>
