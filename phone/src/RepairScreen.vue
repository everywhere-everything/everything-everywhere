<script setup lang="ts">
import { computed, ref } from 'vue';
import { PART_COLOURS } from '../../shared/protocol.ts';
import type { CockpitView, Command, Feeling, FetchObject, PartColour } from '../../shared/protocol.ts';
import type { Words } from '../../shared/worlds.ts';
import CameraScan from './CameraScan.vue';
import ObjectScan from './ObjectScan.vue';
import { useTranslate } from '../../shared/i18n-vue.ts';
import { colourName } from '../../shared/i18n.ts';

const props = defineProps<{ view: CockpitView | undefined; words: Words['cockpit']; playing: boolean; feeling: Feeling | undefined; phoneUrls: string[] }>();
const emit = defineEmits<{ send: [command: Command] }>();

const t = useTranslate();
const scanning = ref<'none' | 'colour' | 'object'>('none');
const dial = ref(0.5);
const shaking = computed(() => (props.view?.malfunction ?? 0) > 0);
// Phones only allow the camera on a secure page (the https address).
const secure = window.isSecureContext;

const tighten = (colour: PartColour) => emit('send', { type: 'cockpit-repair', action: { kind: 'tighten', colour } });
function fitPart(colour: PartColour) {
  scanning.value = 'none';
  emit('send', { type: 'cockpit-repair', action: { kind: 'part', colour } });
}
function showObject(object: FetchObject) {
  scanning.value = 'none';
  emit('send', { type: 'cockpit-repair', action: { kind: 'object', object } });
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
    <h1>{{ t('repair.title') }}</h1>
    <p v-if="feeling" class="said" :class="feeling" role="alert">{{ feeling === 'better' ? t('pilot.better') : t('pilot.worse') }}</p>
    <p v-else class="hint">{{ t('repair.hint', { pilot: words.pilot.toLowerCase() }) }}</p>

    <CameraScan v-if="scanning === 'colour'" @part="fitPart" @close="scanning = 'none'" />
    <ObjectScan v-else-if="scanning === 'object'" @object="showObject" @close="scanning = 'none'" />
    <template v-else>
      <div class="spanners">
        <button v-for="colour in PART_COLOURS" :key="colour" type="button" class="spanner" :class="colour" :disabled="!playing" :aria-label="t('repair.tighten', { colour: colourName(colour) })" @click="tighten(colour)">🔧</button>
      </div>
      <label class="dial">
        <span>{{ t('repair.dial') }}</span>
        <input v-model.number="dial" type="range" min="0" max="1" step="0.01" :disabled="!playing" @input="turn" @change="settle">
      </label>
      <template v-if="secure">
        <button type="button" class="big" :disabled="!playing" @click="scanning = 'colour'">{{ t('repair.fitPart') }}</button>
        <button type="button" class="big" :disabled="!playing" @click="scanning = 'object'">{{ t('repair.showObject') }}</button>
      </template>
      <p v-else class="hint">{{ phoneUrls[0] ? t('repair.needsSecureAt', { url: phoneUrls[0] }) : t('repair.needsCertificate') }}</p>
    </template>
  </section>
</template>
