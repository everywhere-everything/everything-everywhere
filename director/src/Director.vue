<script setup lang="ts">
import { computed, inject, ref, watch } from 'vue';
import { GAMES, MAX_NAME_LENGTH, MAX_PLAYERS } from '../../shared/protocol.ts';
import { gameTitle } from '../../shared/worlds.ts';
import type { Connection } from '../../shared/connection.ts';
import DeviceStatus from './DeviceStatus.vue';
import LivePanel from './LivePanel.vue';
import ChatPanel from './ChatPanel.vue';
import GamekeeperBar from './GamekeeperBar.vue';

const { link, session, status: report, phoneUrls, send } = inject<Connection>('connection')!;
const drafts = ref<string[]>(Array(MAX_PLAYERS).fill(''));
const editing = ref<number>();


// Names typed on another director laptop show up here, except in the field being edited.
watch(session, value => {
  if (!value) return;
  drafts.value = value.names.map((name, slot) => (slot === editing.value ? drafts.value[slot] : name));
});

const playing = computed(() => session.value?.phase === 'playing');
const preflight = computed(() => session.value?.phase === 'preflight');
// The gamekeeper's chat appears once a model is set up on the setup page.
const chatReady = computed(() => {
  const keeper = report.value?.gamekeeper;
  return Boolean(keeper && (keeper.claude !== 'not-set-up' || keeper.openai !== 'not-set-up'));
});
const status = computed(() => {
  if (link.value !== 'connected') return link.value === 'connecting' ? 'Connecting to the TV…' : 'The TV is out of reach. Trying again…';
  return playing.value ? 'Playing' : preflight.value ? 'Preflight: waking every device together' : 'The TV is waiting for you';
});

// A plan switches the TV to its game with its settings; "no plan" keeps the game as it is.
const choosePlan = (id: string) => send(id ? { type: 'plan-activate', id } : { type: 'plan-clear' });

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
  <div>
    <p class="status" :class="link" role="status">{{ status }}</p>

    <div class="control-bar">
      <button type="button" class="start-big" :disabled="link !== 'connected'" @click="start">{{ playing ? 'Start again' : preflight ? 'Skip preflight' : 'Start' }}</button>
      <button type="button" class="stop-big" :disabled="link !== 'connected' || !(playing || preflight)" @click="send({ type: 'stop' })">Stop</button>
      <GamekeeperBar />
    </div>

    <div class="director" :class="{ 'with-chat': chatReady }">
    <div class="layout">
      <form class="panel tonight" aria-labelledby="tonight-heading" @submit.prevent="start">
        <h2 id="tonight-heading">Tonight</h2>
        <fieldset class="games" :disabled="link !== 'connected'">
          <legend>Game</legend>
          <label v-for="game in GAMES" :key="game">
            <input type="radio" name="game" :checked="session?.game === game" @change="send({ type: 'select-game', game })">
            {{ gameTitle(session?.world, game) }}
          </label>
        </fieldset>
        <label v-if="report?.plans.length" class="plan-pick">
          <span>Plan</span>
          <select :value="session?.plan?.id ?? ''" :disabled="link !== 'connected'" @change="choosePlan(($event.target as HTMLSelectElement).value)">
            <option value="">No plan: the game as it is</option>
            <option v-for="plan in report.plans" :key="plan.id" :value="plan.id">{{ plan.title }}</option>
          </select>
        </label>
        <ul v-if="session?.plan?.checklist.length" class="hint checklist"><li v-for="item in session.plan.checklist" :key="item">{{ item }}</li></ul>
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
      </form>
      <LivePanel />
    </div>
    <ChatPanel v-if="chatReady" />
    </div>
    <DeviceStatus :status="link === 'connected' ? report : undefined" />
  </div>
</template>
