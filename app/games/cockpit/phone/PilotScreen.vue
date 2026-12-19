<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue';
import { MAX_MALFUNCTION, PART_COLOURS } from '#shared/protocol.ts';
import type { CockpitView, Command } from '#shared/protocol.ts';
import type { Words } from '#shared/worlds.ts';
import { useTranslate } from '#shared/i18n-vue.ts';
import { colourName, objectName, somethingColour } from '#shared/i18n.ts';
import { tiltAxes } from '../../../pages/phone/src/tilt.ts';

const props = defineProps<{ view: CockpitView | undefined; words: Words['cockpit']; playing: boolean }>();
const emit = defineEmits<{ send: [command: Command] }>();

const t = useTranslate();

// Steering by tilting the phone like a yoke, for families without a controller. Sent about fifteen times a
// second while on; the TV uses it when no controller or keyboard is steering.
const tilting = ref(false);
const secure = window.isSecureContext && typeof DeviceOrientationEvent !== 'undefined';
let neutral: number | null = null;
let steer = { x: 0, y: 0 };
let timer: ReturnType<typeof setInterval> | undefined;
const clamp = (value: number) => Math.max(-1, Math.min(1, value));
function onTilt(event: DeviceOrientationEvent) {
  const { sideways, forwards } = tiltAxes(event, screen.orientation?.angle ?? 0);
  neutral ??= forwards;
  steer = { x: clamp(sideways / 25), y: clamp((forwards - neutral) / 25) };
}
async function startTilt() {
  const permission = (DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> }).requestPermission;
  if (permission && (await permission()) !== 'granted') return;
  neutral = null;
  window.addEventListener('deviceorientation', onTilt);
  timer = setInterval(() => emit('send', { type: 'cockpit-steer', x: steer.x, y: steer.y }), 66);
  tilting.value = true;
}
function stopTilt() {
  window.removeEventListener('deviceorientation', onTilt);
  clearInterval(timer);
  tilting.value = false;
}
const relevel = () => { neutral = null; };
onBeforeUnmount(stopTilt);

// What the pilot should tell the repairer; the TV shows the same on the dashboard.
const advice = computed(() => {
  if (props.view?.state === 'crashed') return t(props.view.wreck === 'engine' ? 'pilot.exploded' : 'pilot.crashed');
  const fault = props.view?.fault;
  if (!fault) return t('pilot.fine', { rings: props.words.rings });
  const colour = colourName(fault.colour);
  switch (fault.kind) {
    case 'loose': return t('pilot.loose', { colour });
    case 'worn': return t('pilot.worn', { colour, something: fault.hunt ? somethingColour(fault.hunt) : '' });
    case 'fetch': return t('pilot.fetch', { colour, object: fault.object ? objectName(fault.object) : '' });
    case 'pressure': return t('pilot.pressure');
  }
});
</script>

<template>
  <section class="pilot">
    <h1>{{ t('pilot.title') }}</h1>
    <p v-if="!playing" class="hint goal">{{ t('pilot.goal') }}</p>
    <div class="lights" :aria-label="t('pilot.malfunction', { level: view?.malfunction ?? 0, max: MAX_MALFUNCTION })">
      <span v-for="i in MAX_MALFUNCTION" :key="i" class="light" :class="{ on: (view?.malfunction ?? 0) >= i }" />
    </div>
    <div class="fault" :class="view?.fault?.colour ?? 'fine'">
      <span class="cog" aria-hidden="true">⚙</span>
      <p>{{ advice }}</p>
      <p v-if="view?.fault?.code" class="code" :aria-label="view.fault.code.join(' ')">
        <span v-for="(digit, index) in view.fault.code" :key="index" :class="[PART_COLOURS[digit - 1], { in: index < (view.fault.entered ?? 0) }]">{{ digit }}</span>
      </p>
      <meter v-if="view?.closeness !== null && view?.closeness !== undefined" min="0" max="1" low="0.6" high="0.9" optimum="1" :value="view.closeness" />
    </div>
    <p class="fuse" :class="{ urgent: view?.fuse !== null && view?.fuse !== undefined && view.fuse <= 5, hidden: view?.fuse === null || view?.fuse === undefined }">{{ view?.fuse !== null && view?.fuse !== undefined ? t('fuse.left', { seconds: view.fuse }) : '' }}</p>
    <div class="feedback">
      <button type="button" class="big better" :disabled="!playing" @click="emit('send', { type: 'cockpit-feedback', feeling: 'better' })">{{ t('pilot.better') }}</button>
      <button type="button" class="big worse" :disabled="!playing" @click="emit('send', { type: 'cockpit-feedback', feeling: 'worse' })">{{ t('pilot.worse') }}</button>
    </div>
    <div v-if="secure" class="feedback">
      <button v-if="!tilting" type="button" class="big" :disabled="!playing" @click="startTilt">{{ t('pilot.tilt') }}</button>
      <template v-else>
        <button type="button" class="big" @click="stopTilt">{{ t('pilot.tiltStop') }}</button>
        <button type="button" class="big" @click="relevel">{{ t('pilot.tiltLevel') }}</button>
      </template>
    </div>
    <button type="button" class="horn" :disabled="!playing" @click="emit('send', { type: 'cockpit-horn' })">{{ t('pilot.toot') }}</button>
    <p class="score">◯ {{ view?.rings ?? 0 }} · ⏱ {{ view?.secondsLeft ?? '…' }} · {{ t('pilot.best', { best: view?.best ?? 0 }) }}</p>
  </section>
</template>
