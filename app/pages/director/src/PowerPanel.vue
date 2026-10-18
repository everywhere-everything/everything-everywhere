<script setup lang="ts">
import { ref } from 'vue';
import type { Command } from '#shared/protocol.ts';

// Turning the Pi off from here, so nobody pulls the plug on a running system. It asks once more first.
defineProps<{ disabled: boolean }>();
const emit = defineEmits<{ send: [command: Command] }>();
const stage = ref<'idle' | 'asking' | 'sent'>('idle');
function shutDown() {
  emit('send', { type: 'pi-shutdown' });
  stage.value = 'sent';
}
</script>

<template>
  <section class="panel" aria-labelledby="power-heading">
    <h2 id="power-heading">Power</h2>
    <p v-if="stage === 'sent'" role="status">The Pi is shutting down. Wait until its green light stops blinking, then you can pull the plug. Plug it back in to start it again.</p>
    <template v-else-if="stage === 'asking'">
      <p>Shut down the Pi now? The TV, the games and the phones stop until it is plugged back in.</p>
      <div class="levers">
        <button type="button" class="danger" :disabled="disabled" @click="shutDown">Yes, shut down</button>
        <button type="button" @click="stage = 'idle'">Cancel</button>
      </div>
    </template>
    <template v-else>
      <p class="hint">Turn the Pi off safely before unplugging it.</p>
      <button type="button" :disabled="disabled" @click="stage = 'asking'">Shut down the Pi</button>
    </template>
  </section>
</template>
