<script setup lang="ts">
import { FIREFLY_COLOURS } from '../../shared/protocol.ts';
import type { Command, FireflyDirection } from '../../shared/protocol.ts';

// The same levers as the Stream Deck, for when it is not plugged in.
defineProps<{ direction: FireflyDirection; playing: boolean; disabled: boolean }>();
const emit = defineEmits<{ send: [command: Command] }>();
</script>

<template>
  <section class="panel" aria-labelledby="firefly-heading">
    <h2 id="firefly-heading">Firefly Jar</h2>
    <div class="levers">
      <button type="button" :disabled="disabled || !playing" @click="emit('send', { type: 'firefly-release' })">Release fireflies</button>
      <button type="button" :aria-pressed="direction.rain" :disabled="disabled" @click="emit('send', { type: 'firefly-rain', on: !direction.rain })">
        {{ direction.rain ? 'Stop the rain' : 'Make it rain' }}
      </button>
      <button type="button" :aria-pressed="direction.owl" :disabled="disabled" @click="emit('send', { type: 'firefly-owl', on: !direction.owl })">
        {{ direction.owl ? 'Owl to sleep' : 'Wake the owl' }}
      </button>
    </div>
    <fieldset class="colours" :disabled="disabled">
      <legend>Catch only</legend>
      <label>
        <input type="radio" name="only" :checked="direction.only === null" @change="emit('send', { type: 'firefly-only', colour: null })">
        any colour
      </label>
      <label v-for="colour in FIREFLY_COLOURS" :key="colour">
        <input type="radio" name="only" :checked="direction.only === colour" @change="emit('send', { type: 'firefly-only', colour })">
        <span class="swatch" :class="colour" aria-hidden="true" />{{ colour }}
      </label>
    </fieldset>
    <p class="hint">While the owl is awake, any swing lets a firefly out of the jar: everyone freezes.</p>
  </section>
</template>
