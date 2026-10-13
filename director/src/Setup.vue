<script setup lang="ts">
import WorldBand from './WorldBand.vue';
import { inject, ref, watch } from 'vue';
import type { Connection } from '../../shared/connection.ts';
import SetupPanel from './SetupPanel.vue';
import VoicePanel from './VoicePanel.vue';
import MusicSetupPanel from './MusicSetupPanel.vue';
import PhoneSetupPanel from './PhoneSetupPanel.vue';
import ActivityPanel from './ActivityPanel.vue';
import GamekeeperSetupPanel from './GamekeeperSetupPanel.vue';
import StorySetupPanel from './StorySetupPanel.vue';
import InventoryPanel from './InventoryPanel.vue';
import PlansPanel from './PlansPanel.vue';
import WorldPanel from './WorldPanel.vue';

// The parent's one-off set-up, a page of its own: credentials for ElevenLabs and Spotify.
const { link, session, status, phoneUrls, activity, send } = inject<Connection>('connection')!;
// Ask for the log on every (re)connection; new entries then arrive by themselves.
watch(link, state => { if (state === 'connected') send({ type: 'activity-request' }); }, { immediate: true });
const emit = defineEmits<{ navigate: [page: 'director'] }>();

// After a Spotify login the Pi sends the browser back here with the outcome.
const spotifyResult = new URLSearchParams(location.search).get('spotify');
const notice = ref(spotifyResult === 'linked' ? 'Spotify is linked.' : spotifyResult ? `Spotify was not linked: ${spotifyResult}` : '');
if (spotifyResult) history.replaceState(null, '', location.pathname);
</script>

<template>
  <main>
    <WorldBand title="Setup" :world="session?.world">
      <a class="button small" href="/director/" @click.prevent="emit('navigate', 'director')">Back to the director</a>
    </WorldBand>
    <p class="status" :class="link" role="status">
      {{ link === 'connected' ? 'Saved in the Pi\'s database. Keys are never shown again, only their last four characters.' : 'Connecting to the Pi…' }}
    </p>
    <p v-if="notice" class="notice" role="status">{{ notice }}</p>
    <div class="layout">
      <WorldPanel v-if="status && session" :worlds="status.worlds" :active="session.world" :places="status.inventory.places" :disabled="link !== 'connected'" @send="send" />
      <PlansPanel v-if="status && session" :plans="status.plans" :active="session.plan" :disabled="link !== 'connected'" @send="send" />
      <InventoryPanel :inventory="status?.inventory" :disabled="link !== 'connected'" @send="send" />
      <VoicePanel v-if="session" :setting="session.voice" :status="status?.voice" :disabled="link !== 'connected'" @send="send" />
      <SetupPanel :status="status?.setup" :phone-urls="phoneUrls" :disabled="link !== 'connected'" @send="send" />
      <MusicSetupPanel v-if="session" :setting="session.music" :status="status?.music" :disabled="link !== 'connected'" @send="send" />
      <PhoneSetupPanel :phone-urls="phoneUrls" />
      <GamekeeperSetupPanel :status="status?.gamekeeper" :disabled="link !== 'connected'" @send="send" />
      <StorySetupPanel :story="status?.story" :disabled="link !== 'connected'" @send="send" />
      <ActivityPanel :entries="activity" />
    </div>
  </main>
</template>
