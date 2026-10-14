<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue';
import type { Command } from '#shared/protocol.ts';
import type { Lab, LabEvent, PhoneReport } from '#shared/lab.ts';
import { tiltAxes } from './tilt.ts';
import LabCamera from './LabCamera.vue';

// The phone in the lab: everything it senses goes to the TV as names and numbers, never a picture. The lab is a
// tool for grown-ups, so its words are in English like the rest of the lab.
const props = defineProps<{ lab: Lab; listen: (listener: (event: LabEvent) => void) => void }>();
const emit = defineEmits<{ send: [command: Command] }>();
const report = (value: PhoneReport) => emit('send', { type: 'lab-phone-report', report: value });

// Reports go out at most this often, so a moving finger or a turning phone does not flood the Pi.
const REPORT_MS = 100;
const PINGS = 5;
const PING_GAP_MS = 300;

// The Dev lab page counts up to ask for a buzz; a phone joining part-way through does not buzz.
watch(() => props.lab.phoneBuzz, (now, before) => { if (now > before) navigator.vibrate?.([200, 100, 200]); });

const tilt = ref<{ sideways: number; forwards: number } | null>(null);
let tiltSentAt = 0;
function onTilt(event: DeviceOrientationEvent) {
  tilt.value = tiltAxes(event, screen.orientation?.angle ?? 0);
  if (performance.now() - tiltSentAt < REPORT_MS) return;
  tiltSentAt = performance.now();
  report({ kind: 'tilt', ...tilt.value });
}
async function startTilt() {
  const permission = (DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> }).requestPermission;
  if (permission && (await permission()) !== 'granted') return;
  window.addEventListener('deviceorientation', onTilt);
  tilt.value = { sideways: 0, forwards: 0 };
}
function stopTilt() {
  window.removeEventListener('deviceorientation', onTilt);
  tilt.value = null;
}

const fingers = new Map<number, { x: number; y: number }>();
const touchAt = ref<{ x: number; y: number } | null>(null);
let touchSentAt = 0;
function touch(event: PointerEvent, phase: 'move' | 'end') {
  const area = (event.currentTarget as HTMLElement).getBoundingClientRect();
  const at = { x: Math.max(0, Math.min(1, (event.clientX - area.left) / area.width)), y: Math.max(0, Math.min(1, (event.clientY - area.top) / area.height)) };
  if (phase === 'end') fingers.delete(event.pointerId); else fingers.set(event.pointerId, at);
  touchAt.value = fingers.size ? at : null;
  if (phase === 'move' && performance.now() - touchSentAt < REPORT_MS) return;
  touchSentAt = performance.now();
  report({ kind: 'touch', ...at, fingers: fingers.size });
}

// The time a message takes to the Pi and back, the middle of a few tries.
const delay = ref<number | null>(null);
const timing = ref(false);
const sentAt = new Map<number, number>();
const trips: number[] = [];
props.listen(event => {
  if (event.source !== 'phone' || event.report.kind !== 'ping') return;
  const at = sentAt.get(event.report.id);
  if (at === undefined) return;
  sentAt.delete(event.report.id);
  trips.push(performance.now() - at);
  if (trips.length < PINGS) return;
  const middle = [...trips].sort((a, b) => a - b)[Math.floor(PINGS / 2)];
  delay.value = Math.round(middle);
  report({ kind: 'delay', ms: delay.value });
  timing.value = false;
});
function timeTrip() {
  trips.length = 0;
  timing.value = true;
  for (let i = 0; i < PINGS; i++) {
    setTimeout(() => {
      const id = Math.floor(Math.random() * 1e9);
      sentAt.set(id, performance.now());
      report({ kind: 'ping', id });
    }, i * PING_GAP_MS);
  }
}

const camera = ref<'off' | 'colour' | 'object'>('off');
onBeforeUnmount(stopTilt);
</script>

<template>
  <section class="lab">
    <h1>Lab</h1>
    <p class="hint">What this phone senses shows on the TV. No picture leaves the phone.</p>

    <h2>Tilt</h2>
    <button v-if="!tilt" type="button" class="big" @click="startTilt">Show my tilt</button>
    <template v-else>
      <p>Sideways {{ tilt.sideways.toFixed(0) }}°, forwards {{ tilt.forwards.toFixed(0) }}°</p>
      <button type="button" @click="stopTilt">Stop</button>
    </template>

    <h2>Touch</h2>
    <div
      class="touch-pad" @pointerdown="touch($event, 'move')" @pointermove="touch($event, 'move')"
      @pointerup="touch($event, 'end')" @pointercancel="touch($event, 'end')"
    >
      <span v-if="touchAt" class="finger" :style="{ left: `${touchAt.x * 100}%`, top: `${touchAt.y * 100}%` }" />
    </div>

    <h2>Camera</h2>
    <div class="levers">
      <button type="button" :aria-pressed="camera === 'colour'" @click="camera = camera === 'colour' ? 'off' : 'colour'">Colour</button>
      <button type="button" :aria-pressed="camera === 'object'" @click="camera = camera === 'object' ? 'off' : 'object'">Objects</button>
    </div>
    <LabCamera v-if="camera !== 'off'" :key="camera" :mode="camera" @report="report" @close="camera = 'off'" />

    <h2>Delay</h2>
    <button type="button" :disabled="timing" @click="timeTrip">{{ timing ? 'Timing…' : 'Time a trip to the Pi and back' }}</button>
    <p v-if="delay !== null">{{ delay }} ms there and back</p>
    <p class="hint">The Dev lab page can make this phone vibrate (not on iPhone).</p>
  </section>
</template>
