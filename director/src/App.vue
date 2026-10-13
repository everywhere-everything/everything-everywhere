<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { GAMES, GAME_TITLES, MAX_NAME_LENGTH, MAX_PLAYERS } from '../../shared/protocol.ts';
import { useConnection } from '../../shared/connection.ts';
import StatusPanel from './StatusPanel.vue';
import FireflyPanel from './FireflyPanel.vue';
import CockpitPanel from './CockpitPanel.vue';
import PhonePanel from './PhonePanel.vue';
import VoicePanel from './VoicePanel.vue';
import MusicPanel from './MusicPanel.vue';
import SetupPanel from './SetupPanel.vue';

const { link, session, status: report, phoneUrls, send } = useConnection();
const drafts = ref<string[]>(Array(MAX_PLAYERS).fill(''));
const editing = ref<number>();

// Setup mode shows the credentials panel; the choice is remembered on this laptop only.
const SETUP_KEY = 'machine-room-setup';
const setupMode = ref(false);
try { setupMode.value = localStorage.getItem(SETUP_KEY) === 'on'; } catch { /* private window */ }
watch(setupMode, on => { try { localStorage.setItem(SETUP_KEY, on ? 'on' : 'off'); } catch { /* private window */ } });

// After a Spotify login the Pi sends the browser back here with the outcome.
const spotifyResult = new URLSearchParams(location.search).get('spotify');
const notice = ref(spotifyResult === 'linked' ? 'Spotify is linked.' : spotifyResult ? `Spotify was not linked: ${spotifyResult}` : '');
if (spotifyResult) { setupMode.value = true; history.replaceState(null, '', location.pathname); }

// Names typed on another director laptop show up here, except in the field being edited.
watch(session, value => {
  if (!value) return;
  drafts.value = value.names.map((name, slot) => (slot === editing.value ? drafts.value[slot] : name));
});

const playing = computed(() => session.value?.phase === 'playing');
const status = computed(() => {
  if (link.value !== 'connected') return link.value === 'connecting' ? 'Connecting to the TV…' : 'The TV is out of reach. Trying again…';
  return playing.value ? 'Playing' : 'The TV is waiting for you';
});

function rename(slot: number) {
  editing.value = undefined;
  send({ type: 'rename', slot, name: drafts.value[slot] });
}

function start() {
  drafts.value.forEach((name, slot) => send({ type: 'rename', slot, name }));
  send({ type: 'start' });
}
</script>

<template>
  <main>
    <header class="top">
      <h1>Director</h1>
      <button type="button" class="small" :aria-pressed="setupMode" @click="setupMode = !setupMode">Setup mode</button>
    </header>
    <p v-if="notice" class="notice" role="status">{{ notice }}</p>
    <p class="status" :class="link" role="status">{{ status }}</p>

    <div class="layout">
      <SetupPanel v-if="setupMode" :status="report?.setup" :phone-urls="phoneUrls" :disabled="link !== 'connected'" @send="send" />
      <form class="panel" @submit.prevent="start">
        <fieldset class="games" :disabled="link !== 'connected'">
          <legend>Game</legend>
          <label v-for="game in GAMES" :key="game">
            <input type="radio" name="game" :checked="session?.game === game" @change="send({ type: 'select-game', game })">
            {{ GAME_TITLES[game] }}
          </label>
        </fieldset>
        <fieldset :disabled="link !== 'connected'">
          <legend>Players</legend>
          <label v-for="(_, slot) in drafts" :key="slot">
            <span>Player {{ slot + 1 }}</span>
            <input
              v-model="drafts[slot]"
              :maxlength="MAX_NAME_LENGTH"
              :placeholder="String(slot + 1)"
              autocomplete="off"
              @focus="editing = slot"
              @change="rename(slot)"
            >
          </label>
          <p class="hint">Controllers take the player numbers in the order they connect. Empty names show the number.</p>
        </fieldset>

        <div class="actions">
          <button type="submit" :disabled="link !== 'connected'">{{ playing ? 'Start again' : 'Start' }}</button>
          <button type="button" :disabled="link !== 'connected' || !playing" @click="send({ type: 'stop' })">Stop</button>
        </div>
      </form>
      <FireflyPanel
        v-if="session?.game === 'firefly'"
        :direction="session.firefly"
        :playing="playing"
        :disabled="link !== 'connected'"
        @send="send"
      />
      <CockpitPanel
        v-if="session?.game === 'cockpit'"
        :direction="session.cockpit"
        :names="session.names"
        :playing="playing"
        :disabled="link !== 'connected'"
        @send="send"
      />
      <PhonePanel :phone-urls="phoneUrls" />
      <VoicePanel v-if="session" :setting="session.voice" :status="report?.voice" :disabled="link !== 'connected'" @send="send" />
      <MusicPanel v-if="session" :setting="session.music" :status="report?.music" :disabled="link !== 'connected'" @send="send" />
      <StatusPanel :status="link === 'connected' ? report : undefined" />
    </div>
  </main>
</template>
