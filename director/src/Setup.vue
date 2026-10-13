<script setup lang="ts">
import { inject, ref } from 'vue';
import type { Connection } from '../../shared/connection.ts';
import SetupPanel from './SetupPanel.vue';
import VoicePanel from './VoicePanel.vue';

// The parent's one-off set-up, a page of its own: credentials for ElevenLabs and Spotify.
const { link, session, status, phoneUrls, send } = inject<Connection>('connection')!;
const emit = defineEmits<{ navigate: [page: 'director'] }>();

// After a Spotify login the Pi sends the browser back here with the outcome.
const spotifyResult = new URLSearchParams(location.search).get('spotify');
const notice = ref(spotifyResult === 'linked' ? 'Spotify is linked.' : spotifyResult ? `Spotify was not linked: ${spotifyResult}` : '');
if (spotifyResult) history.replaceState(null, '', location.pathname);
</script>

<template>
  <main>
    <header class="top">
      <h1>Setup</h1>
      <a class="button small" href="/director/" @click.prevent="emit('navigate', 'director')">Back to the director</a>
    </header>
    <p class="status" :class="link" role="status">
      {{ link === 'connected' ? 'Saved in the Pi\'s database. Keys are never shown again, only their last four characters.' : 'Connecting to the Pi…' }}
    </p>
    <p v-if="notice" class="notice" role="status">{{ notice }}</p>
    <div class="layout">
      <VoicePanel v-if="session" :setting="session.voice" :status="status?.voice" :disabled="link !== 'connected'" @send="send" />
      <SetupPanel :status="status?.setup" :phone-urls="phoneUrls" :disabled="link !== 'connected'" @send="send" />
    </div>
  </main>
</template>
