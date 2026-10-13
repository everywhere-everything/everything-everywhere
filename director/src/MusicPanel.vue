<script setup lang="ts">
import { ref, watch } from 'vue';
import type { Command, MusicStatus } from '../../shared/protocol.ts';

const props = defineProps<{ status: MusicStatus | undefined; disabled: boolean }>();
const emit = defineEmits<{ send: [command: Command] }>();
const chosen = ref('');
const volume = ref(50);
watch(() => props.status?.volume, value => { if (value !== null && value !== undefined) volume.value = value; }, { immediate: true });
</script>

<template>
  <!-- Only when Spotify is linked: linking and the playlists for each game are on the setup page. -->
  <section v-if="status && status.spotify !== 'not-set-up'" class="panel" aria-labelledby="music-heading">
    <h2 id="music-heading">Music on the WiiM</h2>
    <template v-if="status">
      <p v-if="status.error" class="hint warn">{{ status.error }}</p>
      <p>
        <strong>{{ status.playing ? (status.playing.paused ? 'Paused' : 'Playing') : 'Nothing playing' }}</strong>
        <template v-if="status.playing">: {{ status.playing.title }} — {{ status.playing.artist }}</template>
        <template v-if="status.device"> on {{ status.device }}</template>
      </p>
      <div class="levers">
        <select v-model="chosen" :disabled="disabled" aria-label="Playlist">
          <option value="">Carry on where it was</option>
          <option v-for="playlist in status.playlists" :key="playlist.uri" :value="playlist.uri">{{ playlist.name }}</option>
        </select>
        <button type="button" :disabled="disabled" @click="emit('send', { type: 'music-play', uri: chosen || null })">Play</button>
        <button type="button" :disabled="disabled" @click="emit('send', { type: 'music-pause' })">Pause</button>
        <button type="button" :disabled="disabled" @click="emit('send', { type: 'music-refresh' })">Reload playlists</button>
      </div>
      <label class="volume">
        <span>Volume</span>
        <input v-model.number="volume" type="range" min="0" max="100" step="5" :disabled="disabled" @change="emit('send', { type: 'music-volume', percent: volume })">
      </label>
    </template>
  </section>
</template>
