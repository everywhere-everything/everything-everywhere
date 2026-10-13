<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue';
import { MAX_MALFUNCTION } from '../../shared/protocol.ts';
import type { CockpitView, Command } from '../../shared/protocol.ts';
import type { Words } from '../../shared/worlds.ts';

const props = defineProps<{ view: CockpitView | undefined; words: Words['cockpit']; playing: boolean }>();
const emit = defineEmits<{ send: [command: Command] }>();

// Steering by tilting the phone like a yoke, for families without a controller. Sent about fifteen times a
// second while on; the TV uses it when no controller or keyboard is steering.
const tilting = ref(false);
const secure = window.isSecureContext && typeof DeviceOrientationEvent !== 'undefined';
let neutral: number | null = null;
let steer = { x: 0, y: 0 };
let timer: ReturnType<typeof setInterval> | undefined;
const clamp = (value: number) => Math.max(-1, Math.min(1, value));
function onTilt(event: DeviceOrientationEvent) {
  // Sideways and forwards depend on how the phone is turned; landscape is the natural yoke.
  const angle = screen.orientation?.angle ?? 0;
  const [sideways, forwards] = angle === 90 ? [event.beta ?? 0, -(event.gamma ?? 0)] : angle === 270 ? [-(event.beta ?? 0), event.gamma ?? 0] : [event.gamma ?? 0, event.beta ?? 0];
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
  const fault = props.view?.fault;
  if (!fault) return `The engine is fine. Steer through the ${props.words.rings}!`;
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
    <div v-if="secure" class="feedback">
      <button v-if="!tilting" type="button" class="big" :disabled="!playing" @click="startTilt">🛞 Steer by tilting</button>
      <template v-else>
        <button type="button" class="big" @click="stopTilt">Stop tilting</button>
        <button type="button" class="big" @click="relevel">Level here</button>
      </template>
    </div>
    <button type="button" class="horn" :disabled="!playing" @click="emit('send', { type: 'cockpit-horn' })">📯 Toot</button>
    <p class="score">◯ {{ view?.rings ?? 0 }} / {{ view?.goal ?? '…' }}</p>
  </section>
</template>
