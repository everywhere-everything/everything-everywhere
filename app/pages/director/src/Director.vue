<script setup lang="ts">
import { computed, inject } from 'vue';
import { GAMES } from '#shared/protocol.ts';
import { gameTitle } from '#shared/worlds.ts';
import type { Connection } from '#shared/connection.ts';
import DeviceStatus from './DeviceStatus.vue';
import LivePanel from './LivePanel.vue';
import ChatPanel from './ChatPanel.vue';
import GamekeeperBar from './GamekeeperBar.vue';
import PlayerSlots from './PlayerSlots.vue';
import { direct, directing } from './directing.ts';
import { GAMEKEEPER_UI, PLANS_UI } from './gamekeeper-ui.ts';

const { link, session, status: report, phoneUrls, send } = inject<Connection>('connection')!;

const playing = computed(() => session.value?.phase === 'playing');
const preflight = computed(() => session.value?.phase === 'preflight');
// The gamekeeper's chat appears once a model is set up on the setup page.
const chatReady = computed(() => {
  const keeper = report.value?.gamekeeper;
  if (GAMEKEEPER_UI === 'hidden') return false;
  return Boolean(keeper && (keeper.claude !== 'not-set-up' || keeper.openai !== 'not-set-up'));
});
const status = computed(() => {
  if (link.value !== 'connected') return link.value === 'connecting' ? 'Connecting to the TV…' : 'The TV is out of reach. Trying again…';
  return playing.value ? 'Playing' : preflight.value ? 'Preflight: waking every device together' : 'The TV is waiting for you';
});

// A plan switches the TV to its game with its settings; "no plan" keeps the game as it is.
const choosePlan = (id: string) => send(id ? { type: 'plan-activate', id } : { type: 'plan-clear' });

const start = () => send({ type: 'start' });

const people = computed(() => session.value?.people ?? []);
// A name taken off the people list no longer counts.
const chosen = computed(() => people.value.find(person => person.name === directing.value)?.name ?? '');
</script>

<template>
  <div>
    <p class="status" :class="link" role="status">{{ status }}</p>

    <div class="control-bar">
      <button v-if="playing" type="button" class="start-big" :disabled="link !== 'connected'" @click="send({ type: 'stop' })">Stop</button>
      <button v-else type="button" class="start-big" :disabled="link !== 'connected'" @click="start">{{ preflight ? 'Skip preflight' : 'Start' }}</button>
      <GamekeeperBar v-if="GAMEKEEPER_UI === 'shown'" />
    </div>

    <div class="director" :class="{ 'with-chat': chatReady }">
    <div class="layout">
      <form class="panel tonight" aria-labelledby="tonight-heading" @submit.prevent="start">
        <h2 id="tonight-heading">Tonight</h2>
        <label v-if="people.length" class="plan-pick">
          <span>Directing</span>
          <select :value="chosen" @change="direct(($event.target as HTMLSelectElement).value, send)">
            <option value="">choose who</option>
            <option v-for="person in people" :key="person.name" :value="person.name">{{ person.name }}</option>
          </select>
        </label>
        <fieldset class="games" :disabled="link !== 'connected'">
          <legend>Game</legend>
          <label v-for="game in GAMES" :key="game">
            <input type="radio" name="game" :checked="session?.game === game" @change="send({ type: 'select-game', game })">
            {{ gameTitle(session?.world, game) }}
          </label>
        </fieldset>
        <label v-if="PLANS_UI === 'shown' && report?.plans.length" class="plan-pick">
          <span>Plan</span>
          <select :value="session?.plan?.id ?? ''" :disabled="link !== 'connected'" @change="choosePlan(($event.target as HTMLSelectElement).value)">
            <option value="">No plan: the game as it is</option>
            <option v-for="plan in report.plans" :key="plan.id" :value="plan.id">{{ plan.title }}</option>
          </select>
        </label>
        <ul v-if="PLANS_UI === 'shown' && session?.plan?.checklist.length" class="hint checklist"><li v-for="item in session.plan.checklist" :key="item">{{ item }}</li></ul>
        <PlayerSlots />
      </form>
      <LivePanel />
    </div>
    <ChatPanel v-if="chatReady" />
    </div>
    <DeviceStatus :status="link === 'connected' ? report : undefined" />
  </div>
</template>
