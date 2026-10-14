<script setup lang="ts">
import { ref, watch } from 'vue';
import type { Command } from '#shared/protocol.ts';
import { MAX_OUT_OF_BOUNDS, type MadscanDirection } from '#shared/madscan.ts';

// Madscan shows the searcher's phone camera on the TV (decision 91): off until a parent allows it here. Even then it is
// on only during a Madscan round, goes straight from the phone to the TV, and is never recorded, kept or sent outside
// the house. Rooms out of bounds are named in the game's rules.
const props = defineProps<{ madscan: MadscanDirection; disabled: boolean }>();
const emit = defineEmits<{ send: [command: Command] }>();
const rooms = ref(props.madscan.outOfBounds.join(', '));
watch(() => props.madscan.outOfBounds, now => { rooms.value = now.join(', '); });
const saveRooms = () => emit('send', { type: 'madscan-out-of-bounds', places: rooms.value.split(',').map(item => item.trim()).filter(Boolean) });
</script>

<template>
  <section class="panel" aria-labelledby="madscan-setup-heading">
    <h2 id="madscan-setup-heading">Madscan camera</h2>
    <fieldset class="choices stacked" :disabled="disabled">
      <legend>The searcher's phone camera on the TV</legend>
      <label>
        <input type="radio" name="madscan-camera" :checked="madscan.camera === 'not-allowed'" @change="emit('send', { type: 'madscan-camera', camera: 'not-allowed' })">
        <span>Never</span>
      </label>
      <label>
        <input type="radio" name="madscan-camera" :checked="madscan.camera === 'allowed'" @change="emit('send', { type: 'madscan-camera', camera: 'allowed' })">
        <span>During a Madscan round</span>
      </label>
    </fieldset>
    <p class="hint">
      The picture goes straight from the phone to the TV over the home Wi-Fi. Nothing is recorded or kept, and the Pi
      never receives it. Both screens show when the TV can see. People other than the searcher may appear in the picture.
    </p>
    <label class="stacked">
      <span>Rooms out of bounds, up to {{ MAX_OUT_OF_BOUNDS }}, separated by commas</span>
      <input v-model="rooms" type="text" :disabled="disabled" placeholder="bathroom, bedrooms">
    </label>
    <button type="button" :disabled="disabled" @click="saveRooms">Save rooms</button>
  </section>
</template>
