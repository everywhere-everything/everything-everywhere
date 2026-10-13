<script setup lang="ts">
import { ref } from 'vue';
import type { Command, MusicSetting, MusicStatus, Song } from '../../shared/protocol.ts';
import type { World } from '../../shared/worlds.ts';

// The active world's songs. The gamekeeper picks music for each round and chapter and prefers the songs
// kept here; banned songs never play in this world, and explicit songs never play anywhere.
const props = defineProps<{ world: World; status: MusicStatus; setting: MusicSetting; disabled: boolean }>();
const emit = defineEmits<{ send: [command: Command] }>();
const query = ref('');
const moods = ref<Record<string, string>>({});

const search = () => { if (query.value.trim()) emit('send', { type: 'music-search', query: query.value.trim() }); };
const keep = (song: Song) => emit('send', { type: 'music-keep', song: { ...song, mood: (moods.value[song.uri] ?? '').trim() } });
const kept = (uri: string) => props.status.songs.kept.some(song => song.uri === uri);
</script>

<template>
  <section class="panel songs" aria-labelledby="songs-heading">
    <h2 id="songs-heading">Songs in {{ world.name }}</h2>
    <p class="hint">The gamekeeper chooses music for each round and chapter, and prefers the songs kept here. Banned songs never play in this world; explicit songs never play at all.</p>
    <label class="assign">
      <input type="checkbox" :checked="setting.auto === 'on'" :disabled="disabled" @change="emit('send', { type: 'music-auto', auto: ($event.target as HTMLInputElement).checked ? 'on' : 'off' })">
      <span>Start music with each round and stop it after</span>
    </label>

    <h3>Kept for this world</h3>
    <ul v-if="status.songs.kept.length" class="song-list">
      <li v-for="song in status.songs.kept" :key="song.uri">
        <span>{{ song.title }} <small>· {{ song.artist }}<template v-if="song.mood"> · {{ song.mood }}</template></small></span>
        <button type="button" class="small" :disabled="disabled" @click="emit('send', { type: 'music-forget', uri: song.uri, list: 'kept' })">Remove</button>
      </li>
    </ul>
    <p v-else class="hint">None yet. Search below, or press "Keep for this world" while a song plays.</p>

    <form class="steer" @submit.prevent="search">
      <input v-model="query" maxlength="100" placeholder="Find a song: a title, an artist, a film…" :disabled="disabled">
      <button type="submit" :disabled="disabled || !query.trim()">Search</button>
    </form>
    <ul v-if="status.found.length" class="song-list">
      <li v-for="song in status.found" :key="song.uri">
        <span>{{ song.title }} <small>· {{ song.artist }}</small></span>
        <input v-model="moods[song.uri]" class="mood" maxlength="40" placeholder="when? calm, flying…" :disabled="disabled || kept(song.uri)">
        <button type="button" class="small" :disabled="disabled || kept(song.uri)" @click="keep(song)">{{ kept(song.uri) ? 'Kept' : 'Keep' }}</button>
      </li>
    </ul>

    <details v-if="status.songs.banned.length">
      <summary>Banned in this world ({{ status.songs.banned.length }})</summary>
      <ul class="song-list">
        <li v-for="song in status.songs.banned" :key="song.uri">
          <span>{{ song.title }} <small>· {{ song.artist }}</small></span>
          <button type="button" class="small" :disabled="disabled" @click="emit('send', { type: 'music-forget', uri: song.uri, list: 'banned' })">Allow again</button>
        </li>
      </ul>
    </details>
  </section>
</template>
