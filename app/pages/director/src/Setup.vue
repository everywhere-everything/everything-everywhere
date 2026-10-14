<script setup lang="ts">
import { inject, ref } from 'vue';
import type { Connection } from '#shared/connection.ts';
import SetupPanel from './SetupPanel.vue';
import VoicePanel from './VoicePanel.vue';
import PhoneSetupPanel from './PhoneSetupPanel.vue';
import GamekeeperSetupPanel from './GamekeeperSetupPanel.vue';
import StorySetupPanel from './StorySetupPanel.vue';
import InventoryPanel from './InventoryPanel.vue';
import MusicKeyboardPanel from './MusicKeyboardPanel.vue';
import FamilyArtPanel from './FamilyArtPanel.vue';
import GettingStartedPanel from './GettingStartedPanel.vue';
import UsbPanel from './UsbPanel.vue';
import PaperPanel from './PaperPanel.vue';
import PlayersPanel from './PlayersPanel.vue';
import { roomOf } from '#shared/i18n.ts';

// The parent's one-off set-up, a page of its own: credentials for ElevenLabs and Spotify.
const { link, session, status, phoneUrls, send } = inject<Connection>('connection')!;

// After a Spotify login the Pi sends the browser back here with the outcome.
const spotifyResult = new URLSearchParams(location.search).get('spotify');
const notice = ref(spotifyResult === 'linked' ? 'Spotify is linked.' : spotifyResult ? `Spotify was not linked: ${spotifyResult}` : '');
if (spotifyResult) history.replaceState(null, '', location.pathname);
</script>

<template>
  <div>
    <p class="status" :class="link" role="status">
      {{ link === 'connected' ? 'Saved in the Pi\'s database. Keys are never shown again, only their last four characters.' : 'Connecting to the Pi…' }}
    </p>
    <p v-if="notice" class="notice" role="status">{{ notice }}</p>
    <div class="layout">
      <GettingStartedPanel v-if="session" :welcome="session.welcome" :disabled="link !== 'connected'" @send="send" />
      <PlayersPanel />
      <UsbPanel :usb="status?.usb ?? []" :release="status?.health.release ?? null" />
      <InventoryPanel :inventory="status?.inventory" :status="status" :disabled="link !== 'connected'" @send="send" />
      <MusicKeyboardPanel v-if="status?.midi" :midi="status.midi" :disabled="link !== 'connected'" @send="send" />
      <PaperPanel kind="printer" :paper="status?.paper" :world="session?.world" :title="session ? roomOf(session.people, 'en') : 'Machine Room'" :disabled="link !== 'connected'" @send="send" />
      <PaperPanel kind="scanner" :paper="status?.paper" :world="session?.world" :title="session ? roomOf(session.people, 'en') : 'Machine Room'" :disabled="link !== 'connected'" @send="send" />
      <FamilyArtPanel :family-art="status?.familyArt" :disabled="link !== 'connected'" />
      <VoicePanel v-if="session" :language="session.language" :setting="session.voice" :status="status?.voice" :disabled="link !== 'connected'" @send="send" />
      <SetupPanel :status="status?.setup" :phone-urls="phoneUrls" :disabled="link !== 'connected'" @send="send" />
      <PhoneSetupPanel :phone-urls="phoneUrls" />
      <GamekeeperSetupPanel :status="status?.gamekeeper" :disabled="link !== 'connected'" @send="send" />
      <StorySetupPanel :story="status?.story" :disabled="link !== 'connected'" @send="send" />
    </div>
  </div>
</template>
