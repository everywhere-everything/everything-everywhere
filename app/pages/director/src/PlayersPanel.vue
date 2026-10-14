<script setup lang="ts">
import { computed, inject, ref } from 'vue';
import { MAX_NAME_LENGTH, MAX_PEOPLE, type Person } from '#shared/protocol.ts';
import { roomOf } from '#shared/i18n.ts';
import type { Connection } from '#shared/connection.ts';
import PlayerSlots from './PlayerSlots.vue';

// Everyone who may play, and who plays now. The people stay on the Pi: the narrator says their names with Piper on
// the Pi, and they never go to ElevenLabs or another cloud service.
const { link, session, send } = inject<Connection>('connection')!;
const people = computed(() => session.value?.people ?? []);
const adding = ref('');

const save = (next: Person[]) => send({ type: 'people-set', people: next });
function add() {
  const name = adding.value.trim();
  if (!name) return;
  save([...people.value, { name, title: 'in-title' }]);
  adding.value = '';
}
// Someone removed from the list also leaves any slot they were in.
function remove(person: Person) {
  save(people.value.filter(item => item !== person));
  session.value?.names.forEach((name, slot) => { if (name === person.name) send({ type: 'rename', slot, name: '' }); });
}
const setTitle = (person: Person, title: Person['title']) => save(people.value.map(item => (item === person ? { ...item, title } : item)));
const title = computed(() => (session.value ? roomOf(session.value.people, 'en') : ''));
</script>

<template>
  <section class="panel" aria-labelledby="players-heading">
    <h2 id="players-heading">Players</h2>
    <fieldset :disabled="link !== 'connected'">
      <legend>People who may play</legend>
      <ul class="people">
        <li v-for="person in people" :key="person.name">
          <strong>{{ person.name }}</strong>
          <label><input type="checkbox" :checked="person.title === 'in-title'" @change="setTitle(person, ($event.target as HTMLInputElement).checked ? 'in-title' : 'not-in-title')"> in the room's name</label>
          <button type="button" class="small" @click="remove(person)">Remove</button>
        </li>
      </ul>
      <form v-if="people.length < MAX_PEOPLE" class="inline" @submit.prevent="add">
        <label>Name <input v-model="adding" :maxlength="MAX_NAME_LENGTH" autocomplete="off" placeholder="Max"></label>
        <button type="submit" class="small" :disabled="!adding.trim()">Add</button>
      </form>
    </fieldset>
    <p class="hint">The title screens say <strong>{{ title }}</strong>{{ session?.language === 'nl' ? ` (on the TV and phones: ${roomOf(session.people, 'nl')})` : '' }}.</p>
    <PlayerSlots />
    <p class="hint">Names stay on the Pi: the narrator says them with Piper on the Pi, and they never go to ElevenLabs or another cloud service.</p>
  </section>
</template>
