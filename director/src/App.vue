<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { MAX_NAME_LENGTH, MAX_PLAYERS } from '../../shared/protocol.ts';
import { useConnection } from './connection.ts';
import StatusPanel from './StatusPanel.vue';

const { link, session, status: report, send } = useConnection();
const drafts = ref<string[]>(Array(MAX_PLAYERS).fill(''));
const editing = ref<number>();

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
    <h1>Director</h1>
    <p class="status" :class="link" role="status">{{ status }}</p>

    <div class="layout">
      <form class="panel" @submit.prevent="start">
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
      <StatusPanel :status="link === 'connected' ? report : undefined" />
    </div>
  </main>
</template>
