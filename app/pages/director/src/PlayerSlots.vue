<script setup lang="ts">
import { computed, inject, ref, watch } from 'vue';
import { MAX_NAME_LENGTH } from '#shared/protocol.ts';
import type { Connection } from '#shared/connection.ts';

// Who takes each player slot this round: one of the people from the setup page, or nobody (the slot shows its
// number). Before any people are listed, names are typed as before.
const { link, session, send } = inject<Connection>('connection')!;
const people = computed(() => session.value?.people ?? []);
const names = computed(() => session.value?.names ?? []);
const typed = ref<string[]>([]);
watch(names, value => { typed.value = [...value]; }, { immediate: true });

// A person sits in one slot at a time: choosing them for another slot frees the one they were in.
function choose(slot: number, name: string) {
  const elsewhere = names.value.findIndex((other, i) => i !== slot && name && other === name);
  if (elsewhere >= 0) send({ type: 'rename', slot: elsewhere, name: '' });
  send({ type: 'rename', slot, name });
}
// A name typed earlier, or set before the people list existed, stays choosable.
const options = (slot: number) => {
  const current = names.value[slot];
  const listed = people.value.map(person => person.name);
  return current && !listed.includes(current) ? [...listed, current] : listed;
};
</script>

<template>
  <fieldset :disabled="link !== 'connected'">
    <legend>Playing now</legend>
    <label v-for="(name, slot) in names" :key="slot" class="assign">
      <span>Player {{ slot + 1 }}</span>
      <select v-if="people.length" :value="name" @change="choose(slot, ($event.target as HTMLSelectElement).value)">
        <option value="">Nobody (shows {{ slot + 1 }})</option>
        <option v-for="option in options(slot)" :key="option" :value="option">{{ option }}</option>
      </select>
      <input v-else v-model="typed[slot]" :maxlength="MAX_NAME_LENGTH" :placeholder="String(slot + 1)" autocomplete="off" @change="choose(slot, typed[slot].trim())">
    </label>
    <p class="hint">Controllers take the player numbers in the order they connect. {{ people.length ? 'Choose who plays this round; the others sit it out.' : 'Add the people who may play on the setup page to pick them here.' }}</p>
  </fieldset>
</template>
