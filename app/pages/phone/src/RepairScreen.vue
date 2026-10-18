<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { FETCH_OBJECTS, PART_COLOURS } from '#shared/protocol.ts';
import type { CockpitKit, CockpitView, Command, Feeling, FetchObject, PartColour, RepairOutcome } from '#shared/protocol.ts';
import { FAULT_REPAIRS } from '#shared/binding.ts';
import type { Words } from '#shared/worlds.ts';
import CameraScan from './CameraScan.vue';
import ObjectScan from './ObjectScan.vue';
import { useTranslate } from '#shared/i18n-vue.ts';
import { colourName, objectName } from '#shared/i18n.ts';
import { dialFromTilt, tiltAxes } from './tilt.ts';

const props = defineProps<{ view: CockpitView | undefined; words: Words['cockpit']; playing: boolean; feeling: Feeling | undefined; phoneUrls: string[]; kit: CockpitKit | undefined;
  // The flow bench pretends what the camera sees with buttons, so a laptop's camera is not opened.
  camera?: 'real' | 'pretend' }>();
const emit = defineEmits<{ send: [command: Command] }>();

const t = useTranslate();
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

// The screen shakes while the craft is broken, and the phone buzzes each time it gets worse, where phones can.
const shaking = computed(() => (props.view?.malfunction ?? 0) > 0);
watch(() => props.view?.malfunction ?? 0, (now, before) => { if (now > before) navigator.vibrate?.([120, 60, 120]); });

// The open job, and whether this phone is the device cast for it. Only that job's control is shown;
// a job for another device (the panel, the deck, the music keyboard) leaves the screen with just the job line.
const job = computed(() => (props.playing && props.view?.state === 'flying' ? props.view.fault?.kind ?? null : null));
const mine = computed(() => job.value !== null && (!props.kit || props.kit[FAULT_REPAIRS[job.value]] === 'phone'));
const control = computed(() => (mine.value ? job.value : null));
watch(control, now => { if (now !== 'pressure') stopTilt(); });
// The camera opens by itself for a camera job and stays open until the job is done; Back closes it until reopened.
const cameraClosed = ref(false);
watch(job, () => { cameraClosed.value = false; });
// Phones only allow the camera on a secure page (the https address).
const secure = window.isSecureContext;

// What the repairer is here to do: the kind of job, never which part or object. The pilot says that.
const jobLine = computed(() => {
  if (props.view?.state === 'crashed') return t(props.view.wreck === 'engine' ? 'repair.mission.exploded' : 'repair.mission.crashed');
  return t(job.value ? `repair.mission.${job.value}` as const : 'repair.mission.none');
});

// How long until the engine blows up, and how much of the reset code is in (never the code itself: the pilot says that).
const fuse = computed(() => (job.value ? props.view?.fuse ?? null : null));
const codeLength = computed(() => props.view?.fault?.code?.length ?? 5);
const entered = computed(() => props.view?.fault?.entered ?? 0);

// Each attempt says what it did, so nobody wonders whether it counted. It pops up over the screen rather than
// pushing the controls down, so a finger on the keypad never lands on the wrong key.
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

// The keypad's 1 to 4 are the four coloured buttons in part order, so they reach the world as presses of those colours.
const key = (colour: PartColour) => emit('send', { type: 'cockpit-repair', action: { kind: 'tighten', colour } });
// The camera keeps reporting what it sees while it stays open, so the same thing counts once every few seconds.
let lastShown = { what: '', at: 0 };
function shown(what: string): boolean {
  const now = performance.now();
  if (what === lastShown.what && now - lastShown.at < 3000) return false;
  lastShown = { what, at: now };
  return true;
}
function fitPart(colour: PartColour) {
  if (shown(colour)) emit('send', { type: 'cockpit-repair', action: { kind: 'part', colour } });
}
function showObject(object: FetchObject) {
  if (shown(object)) emit('send', { type: 'cockpit-repair', action: { kind: 'object', object } });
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
    <p class="hint">{{ t('repair.hint', { pilot: words.pilot.toLowerCase() }) }}</p>
    <p class="mission" :class="job ?? 'idle'">{{ jobLine }}</p>
    <p class="fuse" :class="{ urgent: fuse !== null && fuse <= 5, hidden: fuse === null }" aria-live="polite">{{ fuse !== null ? t('fuse.left', { seconds: fuse }) : '' }}</p>

    <template v-if="control === 'loose'">
      <div class="keypad">
        <button v-for="(colour, index) in PART_COLOURS" :key="colour" type="button" class="key" :class="colour" :aria-label="t('repair.key', { digit: index + 1 })" @click="key(colour)">{{ index + 1 }}</button>
      </div>
      <p class="code-progress" :aria-label="t('repair.code', { entered, length: codeLength })">
        <span v-for="i in codeLength" :key="i" :class="{ in: i <= entered }" />
      </p>
    </template>
    <template v-else-if="control === 'pressure'">
      <label class="dial">
        <span>{{ t('repair.dial') }}</span>
        <input v-model.number="dial" type="range" min="0" max="1" step="0.01" @pointerdown="touching = true" @pointerup="touching = false" @pointercancel="touching = false" @input="turn" @change="settle">
      </label>
      <template v-if="canTilt">
        <button type="button" class="big" :class="{ active: tilting }" @click="tilting ? stopTilt() : startTilt()">{{ tilting ? t('repair.tiltStop') : t('repair.tilt') }}</button>
        <p v-if="tilting" class="hint">{{ t('repair.tiltHint') }}</p>
      </template>
    </template>
    <div v-else-if="camera === 'pretend' && control === 'worn'" class="spanners">
      <button v-for="colour in PART_COLOURS" :key="colour" type="button" class="spanner pretend" :class="colour" @click="fitPart(colour)">📷 {{ colourName(colour) }}</button>
    </div>
    <div v-else-if="camera === 'pretend' && control === 'fetch'" class="pretend-objects">
      <button v-for="object in FETCH_OBJECTS" :key="object" type="button" class="big" @click="showObject(object)">🔍 {{ objectName(object) }}</button>
    </div>
    <template v-else-if="control === 'worn' || control === 'fetch'">
      <p v-if="!secure" class="hint">{{ phoneUrls[0] ? t('repair.needsSecureAt', { url: phoneUrls[0] }) : t('repair.needsCertificate') }}</p>
      <button v-else-if="cameraClosed" type="button" class="big" @click="cameraClosed = false">{{ control === 'worn' ? t('repair.fitPart') : t('repair.showObject') }}</button>
      <CameraScan v-else-if="control === 'worn'" @part="fitPart" @close="cameraClosed = true" />
      <ObjectScan v-else @object="showObject" @close="cameraClosed = true" />
    </template>

    <div class="toasts">
      <p v-if="feeling" class="said" :class="feeling" role="alert">{{ feeling === 'better' ? t('pilot.better') : t('pilot.worse') }}</p>
      <p v-if="result" class="result" :class="result" role="status">{{ t(`repair.result.${result}` as const) }}</p>
    </div>
  </section>
</template>
