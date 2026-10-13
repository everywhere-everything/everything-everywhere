<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { PART_COLOURS } from '../../shared/protocol.ts';
import type { CockpitView, Command, Feeling, FetchObject, PartColour, RepairOutcome } from '../../shared/protocol.ts';
import type { Words } from '../../shared/worlds.ts';
import CameraScan from './CameraScan.vue';
import ObjectScan from './ObjectScan.vue';
import { useTranslate } from '../../shared/i18n-vue.ts';
import { colourName } from '../../shared/i18n.ts';
import { dialFromTilt, tiltAxes } from './tilt.ts';

const props = defineProps<{ view: CockpitView | undefined; words: Words['cockpit']; playing: boolean; feeling: Feeling | undefined; phoneUrls: string[] }>();
const emit = defineEmits<{ send: [command: Command] }>();

const t = useTranslate();
const scanning = ref<'none' | 'colour' | 'object'>('none');
const dial = ref(props.view?.dial ?? 0.5);
// The dial follows the engine's, so a fresh flight or a swapped seat does not start with a jump;
// while a finger is on it the finger wins.
let touching = false;
const tilting = ref(false);
watch(() => props.view?.dial, level => { if (!touching && !tilting.value && level !== undefined) dial.value = level; });

// The dial can also be set by tilting the phone: forwards for more, back for less, from where it stood.
const canTilt = window.isSecureContext && typeof DeviceOrientationEvent !== 'undefined';
let neutral: number | null = null;
let startLevel = 0.5;
function onTilt(event: DeviceOrientationEvent) {
  const { forwards } = tiltAxes(event, screen.orientation?.angle ?? 0);
  neutral ??= forwards;
  dial.value = dialFromTilt(forwards, neutral, startLevel);
  turn();
}
async function startTilt() {
  const permission = (DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> }).requestPermission;
  if (permission && (await permission()) !== 'granted') return;
  neutral = null;
  startLevel = dial.value;
  window.addEventListener('deviceorientation', onTilt);
  tilting.value = true;
}
function stopTilt() {
  window.removeEventListener('deviceorientation', onTilt);
  if (tilting.value) settle();
  tilting.value = false;
}
onBeforeUnmount(stopTilt);
const shaking = computed(() => (props.view?.malfunction ?? 0) > 0);
// Phones only allow the camera on a secure page (the https address).
const secure = window.isSecureContext;

// What the repairer is here to do: the kind of job, never which part or object. The pilot says that.
const job = computed(() => {
  if (props.view?.state === 'crashed') return t('repair.mission.crashed');
  const kind = props.view?.fault?.kind;
  return t(kind ? `repair.mission.${kind}` as const : 'repair.mission.none');
});

// Each attempt says what it did, so nobody wonders whether it counted.
const result = ref<RepairOutcome | undefined>();
let clearResult: ReturnType<typeof setTimeout> | undefined;
watch(() => props.view?.repair?.n, (now, before) => {
  const repair = props.view?.repair;
  if (!repair || now === before) return;
  result.value = repair.outcome;
  if (repair.outcome === 'fixed') navigator.vibrate?.([60]);
  clearTimeout(clearResult);
  clearResult = setTimeout(() => { result.value = undefined; }, 2200);
});
onBeforeUnmount(() => clearTimeout(clearResult));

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
    <p v-if="!playing" class="hint goal">{{ t('repair.goal') }}</p>
    <p v-if="feeling" class="said" :class="feeling" role="alert">{{ feeling === 'better' ? t('pilot.better') : t('pilot.worse') }}</p>
    <p v-else class="hint">{{ t('repair.hint', { pilot: words.pilot.toLowerCase() }) }}</p>
    <p class="mission" :class="view?.fault && view.state === 'flying' ? view.fault.kind : 'idle'">{{ job }}</p>
    <p v-if="result" class="result" :class="result" role="status">{{ t(`repair.result.${result}` as const) }}</p>

    <CameraScan v-if="scanning === 'colour'" @part="fitPart" @close="scanning = 'none'" />
    <ObjectScan v-else-if="scanning === 'object'" @object="showObject" @close="scanning = 'none'" />
    <template v-else>
      <div class="spanners">
        <button v-for="colour in PART_COLOURS" :key="colour" type="button" class="spanner" :class="colour" :disabled="!playing" :aria-label="t('repair.tighten', { colour: colourName(colour) })" @click="tighten(colour)">🔧</button>
      </div>
      <label class="dial">
        <span>{{ t('repair.dial') }}</span>
        <input v-model.number="dial" type="range" min="0" max="1" step="0.01" :disabled="!playing" @pointerdown="touching = true" @pointerup="touching = false" @pointercancel="touching = false" @input="turn" @change="settle">
      </label>
      <template v-if="canTilt">
        <button type="button" class="big" :class="{ active: tilting }" :disabled="!playing" @click="tilting ? stopTilt() : startTilt()">{{ tilting ? t('repair.tiltStop') : t('repair.tilt') }}</button>
        <p v-if="tilting" class="hint">{{ t('repair.tiltHint') }}</p>
      </template>
      <template v-if="secure">
        <button type="button" class="big" :disabled="!playing" @click="scanning = 'colour'">{{ t('repair.fitPart') }}</button>
        <button type="button" class="big" :disabled="!playing" @click="scanning = 'object'">{{ t('repair.showObject') }}</button>
      </template>
      <p v-else class="hint">{{ phoneUrls[0] ? t('repair.needsSecureAt', { url: phoneUrls[0] }) : t('repair.needsCertificate') }}</p>
    </template>
  </section>
</template>
