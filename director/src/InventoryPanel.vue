<script setup lang="ts">
import { ref, watch } from 'vue';
import { DEVICE_KINDS, MANIFESTS } from '../../shared/capabilities.ts';
import type { Connected, DeviceKind, Inventory, Place } from '../../shared/capabilities.ts';
import type { Command } from '../../shared/protocol.ts';

// What the family has and where they play. Games and the coming game designer choose from this list,
// so every kit is playable; only the Pi and the TV are required.
const props = defineProps<{ inventory: (Inventory & { connected: Connected }) | undefined; disabled: boolean }>();
const emit = defineEmits<{ send: [command: Command] }>();

const LISTED = DEVICE_KINDS.filter(kind => kind !== 'parent');
const REQUIRED: DeviceKind[] = ['tv', 'pi'];
const counts = ref<Record<string, number>>({});
const notes = ref<Record<string, string>>({});
const places = ref<Place[]>([]);
let loaded = false;
// Fill the form once from the Pi; afterwards the form is the parent's until they save.
watch(() => props.inventory, inventory => {
  if (!inventory || loaded) return;
  loaded = true;
  for (const kind of LISTED) {
    const item = inventory.items.find(entry => entry.kind === kind);
    counts.value[kind] = item?.count ?? (REQUIRED.includes(kind) ? 1 : 0);
    notes.value[kind] = item?.note ?? '';
  }
  places.value = inventory.places.map(place => ({ ...place }));
}, { immediate: true });

function save() {
  emit('send', {
    type: 'inventory-set',
    inventory: {
      items: LISTED.filter(kind => (counts.value[kind] ?? 0) > 0 || notes.value[kind]).map(kind => ({ kind, count: Number(counts.value[kind] ?? 0), note: notes.value[kind] ?? '' })),
      places: places.value.filter(place => place.name.trim()),
    },
  });
}
const capabilityList = (kind: DeviceKind) => MANIFESTS[kind].offers.filter(offer => offer.capability !== 'parent').map(offer => offer.capability).join(', ');
</script>

<template>
  <section class="panel inventory" aria-labelledby="inventory-heading">
    <h2 id="inventory-heading">Inventory</h2>
    <p class="hint">What the family has and where you play. Only the Pi and the TV are required; games use whatever else is here, and you as a stand-in where something is missing.</p>
    <form @submit.prevent="save">
      <fieldset :disabled="disabled">
        <table class="kit">
          <thead><tr><th>Device</th><th>Owned</th><th>Here now</th><th>Can do</th><th>Note</th></tr></thead>
          <tbody>
            <tr v-for="kind in LISTED" :key="kind">
              <th>{{ MANIFESTS[kind].name }}<small v-if="MANIFESTS[kind].needs" class="hint"><br>{{ MANIFESTS[kind].needs }}</small></th>
              <td><input v-model.number="counts[kind]" type="number" min="0" max="20" :disabled="REQUIRED.includes(kind)" :aria-label="`${MANIFESTS[kind].name} owned`"></td>
              <td :class="(inventory?.connected[kind] ?? 0) > 0 ? 'here' : 'away'">
                {{ MANIFESTS[kind].detected === 'declared' ? '–' : inventory?.connected[kind] ?? 0 }}
              </td>
              <td class="hint">{{ capabilityList(kind) }}</td>
              <td><input v-model="notes[kind]" maxlength="80" :aria-label="`${MANIFESTS[kind].name} note`"></td>
            </tr>
          </tbody>
        </table>
        <h3>Places</h3>
        <p class="hint">Rooms and corners the games may use, such as "behind the sofa: the engine room".</p>
        <div v-for="(place, index) in places" :key="index" class="place">
          <input v-model="place.name" maxlength="40" placeholder="Name" aria-label="Place name">
          <input v-model="place.note" maxlength="120" placeholder="What it is good for" aria-label="Place note">
          <button type="button" class="small" @click="places.splice(index, 1)">Remove</button>
        </div>
        <div class="levers">
          <button type="button" class="small" @click="places.push({ name: '', note: '' })">Add a place</button>
          <button type="submit">Save</button>
        </div>
      </fieldset>
    </form>
  </section>
</template>
