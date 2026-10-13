<script setup lang="ts">
import { computed, ref } from 'vue';
import { PART_COLOURS } from '../../shared/protocol.ts';
import type { CockpitView, Command, Feeling, PartColour } from '../../shared/protocol.ts';
import type { Words } from '../../shared/worlds.ts';
import CameraScan from './CameraScan.vue';

const props = defineProps<{ view: CockpitView | undefined; words: Words['cockpit']; playing: boolean; feeling: Feeling | undefined; phoneUrls: string[] }>();
const emit = defineEmits<{ send: [command: Command] }>();

const scanning = ref(false);
const dial = ref(0.5);
const shaking = computed(() => (props.view?.malfunction ?? 0) > 0);
// Phones only allow the camera on a secure page (the https address).
const secure = window.isSecureContext;

const tighten = (colour: PartColour) => emit('send', { type: 'cockpit-repair', action: { kind: 'tighten', colour } });
function fitPart(colour: PartColour) {
  scanning.value = false;
  emit('send', { type: 'cockpit-repair', action: { kind: 'part', colour } });
}
// The dial sends at most every 80 ms while it turns.
let lastDial = 0;
function turn() {
  const now = performance.now();
  if (now - lastDial < 80) return;
  lastDial = now;
  emit('send', { type: 'cockpit-repair', action: { kind: 'dial', level: dial.value } });
}
const settle = () => emit('send', { type: 'cockpit-repair', action: { kind: 'dial', level: dial.value } });
</script>

<template>
  <section class="repair" :class="{ shaking }">
    <h1>You fix the engine!</h1>
    <p v-if="feeling" class="said" :class="feeling" role="alert">{{ feeling === 'better' ? '👍 Better!' : '👎 Worse!' }}</p>
    <p v-else class="hint">Listen to the {{ words.pilot.toLowerCase() }}. Press, turn or show a part.</p>

    <CameraScan v-if="scanning" @part="fitPart" @close="scanning = false" />
    <template v-else>
      <div class="spanners">
        <button v-for="colour in PART_COLOURS" :key="colour" type="button" class="spanner" :class="colour" :disabled="!playing" :aria-label="`Tighten ${colour}`" @click="tighten(colour)">🔧</button>
      </div>
      <label class="dial">
        <span>Pressure dial</span>
        <input v-model.number="dial" type="range" min="0" max="1" step="0.01" :disabled="!playing" @input="turn" @change="settle">
      </label>
      <button v-if="secure" type="button" class="big" :disabled="!playing" @click="scanning = true">📷 Fit a new part</button>
      <p v-else class="hint">The camera needs the secure address{{ phoneUrls[0] ? `: ${phoneUrls[0]}` : '. Ask a grown-up to set up the certificate.' }}</p>
    </template>
  </section>
</template>
