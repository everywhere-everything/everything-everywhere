<script setup lang="ts">
import { inject, ref, watch } from 'vue';
import { MAX_NAME_LENGTH, MAX_PLAYERS } from '#shared/protocol.ts';
import type { Connection } from '#shared/connection.ts';

// The people playing, by player number. The same names as on the Live page; they stay on the Pi and never go to
// a cloud service.
const { link, session, send } = inject<Connection>('connection')!;
const drafts = ref<string[]>(Array(MAX_PLAYERS).fill(''));
const editing = ref<number>();
const saved = ref<number>();

// Names typed elsewhere show up here, except in the field being edited.
watch(session, value => {
  if (!value) return;
  drafts.value = value.names.map((name, slot) => (slot === editing.value ? drafts.value[slot] : name));
}, { immediate: true });

function rename(slot: number) {
  editing.value = undefined;
  send({ type: 'rename', slot, name: drafts.value[slot] });
  saved.value = slot;
}
</script>

<template>
  <section class="panel" aria-labelledby="players-heading">
    <h2 id="players-heading">Players</h2>
    <fieldset :disabled="link !== 'connected'">
      <legend>Who is playing</legend>
      <label v-for="(_, slot) in drafts" :key="slot" class="assign">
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
    </fieldset>
    <p v-if="saved !== undefined && session?.names[saved] === drafts[saved]" class="hint" role="status">
      {{ drafts[saved] ? `Player ${saved + 1} is ${drafts[saved]}.` : `Player ${saved + 1} shows as ${saved + 1}.` }}
    </p>
    <p class="hint">Controllers take the player numbers in the order they connect; empty names show the number. Names stay on the Pi: the narrator says them with Piper on the Pi, and they never go to ElevenLabs or another cloud service. They can also be changed on the Live page.</p>
  </section>
</template>
