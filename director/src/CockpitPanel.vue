<script setup lang="ts">
import type { CockpitDirection, Command } from '../../shared/protocol.ts';

// The parent's levers in the cockpit. The kids swap pilots on the Stream Deck; this is the same switch.
defineProps<{ direction: CockpitDirection; names: string[]; playing: boolean; disabled: boolean }>();
const emit = defineEmits<{ send: [command: Command] }>();
</script>

<template>
  <section class="panel" aria-labelledby="cockpit-heading">
    <h2 id="cockpit-heading">Cockpit</h2>
    <p>
      Flying: <strong>{{ (direction.pilot === 'left' ? names[0] : names[1]) || `${direction.pilot} seat` }}</strong>
      (the {{ direction.pilot }} seat). Player 1 sits on the left, player 2 on the right.
    </p>
    <div class="levers">
      <button type="button" :disabled="disabled" @click="emit('send', { type: 'cockpit-swap' })">Swap pilots</button>
      <button type="button" :disabled="disabled || !playing" @click="emit('send', { type: 'cockpit-break' })">Break something</button>
      <button type="button" :disabled="disabled || !playing" @click="emit('send', { type: 'cockpit-fix' })">Fix everything</button>
    </div>
    <p class="hint">Something also breaks by itself every 15 to 30 seconds. Wrong repairs make the craft shake; fixing calms it.</p>
  </section>
</template>
