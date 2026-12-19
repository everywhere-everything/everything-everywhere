<script setup lang="ts">
import { PLATFORMER_LEVELS } from '#shared/platformer-levels.ts';
import type { Command } from '#shared/protocol.ts';

// The level a round starts on. Choosing one while a round is running restarts the platformer on that level.
defineProps<{ level: number; disabled: boolean }>();
const emit = defineEmits<{ send: [command: Command] }>();
</script>

<template>
  <div class="live-game">
    <label class="assign"><span>Level</span>
      <select :value="level" :disabled="disabled" @change="emit('send', { type: 'platformer-level', level: Number(($event.target as HTMLSelectElement).value) })">
        <option v-for="(item, index) in PLATFORMER_LEVELS" :key="index" :value="index + 1">{{ index + 1 }}. {{ item.name }}</option>
      </select>
    </label>
    <p class="hint">Every round starts on this level. When the children finish a level, the game moves on to the next one by itself.</p>
  </div>
</template>
