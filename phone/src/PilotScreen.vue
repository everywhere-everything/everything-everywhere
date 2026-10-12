<script setup lang="ts">
import { computed } from 'vue';
import { MAX_MALFUNCTION } from '../../shared/protocol.ts';
import type { CockpitView, Command } from '../../shared/protocol.ts';

const props = defineProps<{ view: CockpitView | undefined; playing: boolean }>();
const emit = defineEmits<{ send: [command: Command] }>();

// What the pilot should tell the repairer; the TV shows the same on the dashboard.
const advice = computed(() => {
  const fault = props.view?.fault;
  if (!fault) return 'The engine is fine. Steer through the rings!';
  switch (fault.kind) {
    case 'loose': return `The ${fault.colour} part is loose. Tell them to press ${fault.colour} three times.`;
    case 'worn': return `The ${fault.colour} part is worn out. Tell them to find something ${fault.colour} and show it to their camera.`;
    case 'pressure': return 'The pressure is wrong. Watch the gauge and tell them: more, less, stop!';
  }
});
</script>

<template>
  <section class="pilot">
    <h1>You fly!</h1>
    <div class="lights" :aria-label="`Malfunction ${view?.malfunction ?? 0} of ${MAX_MALFUNCTION}`">
      <span v-for="i in MAX_MALFUNCTION" :key="i" class="light" :class="{ on: (view?.malfunction ?? 0) >= i }" />
    </div>
    <div class="fault" :class="view?.fault?.colour ?? 'fine'">
      <span class="cog" aria-hidden="true">⚙</span>
      <p>{{ advice }}</p>
      <meter v-if="view?.closeness !== null && view?.closeness !== undefined" min="0" max="1" low="0.6" high="0.9" optimum="1" :value="view.closeness" />
    </div>
    <div class="feedback">
      <button type="button" class="big better" :disabled="!playing" @click="emit('send', { type: 'cockpit-feedback', feeling: 'better' })">👍 Better!</button>
      <button type="button" class="big worse" :disabled="!playing" @click="emit('send', { type: 'cockpit-feedback', feeling: 'worse' })">👎 Worse!</button>
    </div>
    <button type="button" class="horn" :disabled="!playing" @click="emit('send', { type: 'cockpit-horn' })">📯 Toot</button>
    <p class="score">◯ {{ view?.rings ?? 0 }} / {{ view?.goal ?? '…' }}</p>
  </section>
</template>
