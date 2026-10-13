<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { GAMES, GAME_TITLES, MAX_NAME_LENGTH, MAX_PLAYERS } from '../../shared/protocol.ts';
import { inject } from 'vue';
import type { Connection } from '../../shared/connection.ts';
import StatusPanel from './StatusPanel.vue';
import FireflyPanel from './FireflyPanel.vue';
import CockpitPanel from './CockpitPanel.vue';
import PhonePanel from './PhonePanel.vue';
import ChatPanel from './ChatPanel.vue';
import StoryPanel from './StoryPanel.vue';
import MusicPanel from './MusicPanel.vue';

const { link, session, status: report, phoneUrls, send } = inject<Connection>('connection')!;
const emit = defineEmits<{ navigate: [page: 'setup'] }>();
const drafts = ref<string[]>(Array(MAX_PLAYERS).fill(''));
const editing = ref<number>();


// Names typed on another director laptop show up here, except in the field being edited.
watch(session, value => {
  if (!value) return;
  drafts.value = value.names.map((name, slot) => (slot === editing.value ? drafts.value[slot] : name));
});

const playing = computed(() => session.value?.phase === 'playing');
// The gamekeeper's chat appears once a model is set up on the setup page.
const chatReady = computed(() => {
  const keeper = report.value?.gamekeeper;
  return Boolean(keeper && (keeper.claude !== 'not-set-up' || keeper.openai !== 'not-set-up'));
});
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
      <h1>Machine room director</h1>
      <a class="button small" href="/director/setup" @click.prevent="emit('navigate', 'setup')">Setup</a>
    </header>
    <p class="status" :class="link" role="status">{{ status }}</p>

    <div class="director" :class="{ 'with-chat': chatReady }">
    <div class="layout">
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
        :inventory="report?.inventory"
        :playing="playing"
        :disabled="link !== 'connected'"
        @send="send"
      />
      <StoryPanel v-if="chatReady && report && session" :story="report.story" :look="session.look" :disabled="link !== 'connected'" @send="send" />
      <PhonePanel :phone-urls="phoneUrls" />
      <MusicPanel :status="report?.music" :disabled="link !== 'connected'" @send="send" />
      <StatusPanel :status="link === 'connected' ? report : undefined" />
    </div>
    <ChatPanel v-if="chatReady" />
    </div>
  </main>
</template>
