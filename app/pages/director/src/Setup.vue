<script setup lang="ts">
import { computed, inject, ref } from 'vue';
import type { Connection } from '#shared/connection.ts';
import SetupPanel from './SetupPanel.vue';
import VoicePanel from './VoicePanel.vue';
import LanguagePanel from './LanguagePanel.vue';
import PhoneSetupPanel from './PhoneSetupPanel.vue';
import GamekeeperSetupPanel from './GamekeeperSetupPanel.vue';
import { GAMEKEEPER_UI } from './gamekeeper-ui.ts';
import StorySetupPanel from './StorySetupPanel.vue';
import InventoryPanel from './InventoryPanel.vue';
import MusicKeyboardPanel from './MusicKeyboardPanel.vue';
import FamilyArtPanel from './FamilyArtPanel.vue';
import GettingStartedPanel from './GettingStartedPanel.vue';
import PaperPanel from './PaperPanel.vue';
import PlayersPanel from './PlayersPanel.vue';
import MadscanSetupPanel from './MadscanSetupPanel.vue';
import { roomOf } from '#shared/i18n.ts';

// The parent's one-off set-up, a page of its own: credentials for ElevenLabs and Spotify.
const { link, session, status, phoneUrls, send } = inject<Connection>('connection')!;

// After a Spotify login the Pi sends the browser back here with the outcome.
const spotifyResult = new URLSearchParams(location.search).get('spotify');
const notice = ref(spotifyResult === 'linked' ? 'Spotify is linked.' : spotifyResult ? `Spotify was not linked: ${spotifyResult}` : '');
if (spotifyResult) history.replaceState(null, '', location.pathname);
const title = computed(() => (session.value ? roomOf(session.value.people, 'en') : 'Machine Room'));
</script>

<template>
  <div>
    <p v-if="link !== 'connected'" class="status" :class="link" role="status">Connecting to the Pi…</p>
    <p v-if="notice" class="notice" role="status">{{ notice }}</p>
    <GettingStartedPanel v-if="session" class="setup-intro" :welcome="session.welcome" :disabled="link !== 'connected'" @send="send" />
    <section class="setup-group" aria-labelledby="setup-people">
      <h2 id="setup-people" class="group-heading">Family, language and voices</h2>
      <div class="setup-grid">
        <LanguagePanel v-if="session" :language="session.language" :disabled="link !== 'connected'" @send="send" />
        <PlayersPanel />
        <VoicePanel v-if="session" :setting="session.voice" :status="status?.voice" :disabled="link !== 'connected'" @send="send" />
        <FamilyArtPanel :family-art="status?.familyArt" :disabled="link !== 'connected'" />
      </div>
    </section>
    <section class="setup-group" aria-labelledby="setup-devices">
      <h2 id="setup-devices" class="group-heading">Devices</h2>
      <div class="setup-grid">
        <PaperPanel kind="printer" :paper="status?.paper" :world="session?.world" :title="title" :disabled="link !== 'connected'" @send="send" />
        <PaperPanel kind="scanner" :paper="status?.paper" :world="session?.world" :title="title" :disabled="link !== 'connected'" @send="send" />
        <PhoneSetupPanel :phone-urls="phoneUrls" />
        <MadscanSetupPanel v-if="session" :madscan="session.madscan" :disabled="link !== 'connected'" @send="send" />
        <MusicKeyboardPanel v-if="status?.midi" :midi="status.midi" :disabled="link !== 'connected'" @send="send" />
        <InventoryPanel :inventory="status?.inventory" :status="status" :usb="status?.usb ?? []" :release="status?.health.release ?? null" :disabled="link !== 'connected'" @send="send" />
      </div>
    </section>
    <section class="setup-group" aria-labelledby="setup-services">
      <h2 id="setup-services" class="group-heading">Services and keys</h2>
      <div class="setup-grid">
        <SetupPanel :status="status?.setup" :phone-urls="phoneUrls" :disabled="link !== 'connected'" @send="send" />
        <StorySetupPanel v-if="GAMEKEEPER_UI === 'shown'" :story="status?.story" :disabled="link !== 'connected'" @send="send" />
        <GamekeeperSetupPanel v-if="GAMEKEEPER_UI === 'shown'" :status="status?.gamekeeper" :disabled="link !== 'connected'" @send="send" />
      </div>
    </section>
  </div>
</template>
