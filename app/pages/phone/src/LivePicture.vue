<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { PictureSender, type SenderProblem, type SenderState } from './picture-sender.ts';
import type { Command } from '#shared/protocol.ts';
import type { LabEvent, PictureSignal } from '#shared/lab.ts';

// The live picture in the lab (decision 91): this phone's camera goes straight to the TV over WebRTC. The Pi only
// passes on how the two find each other. Nothing is recorded or kept, and the camera stops when the page is hidden.
// The lab is a tool for grown-ups, so its words are in English like the rest of the lab.
const props = defineProps<{ listen: (listener: (event: LabEvent) => void) => void }>();
const emit = defineEmits<{ send: [command: Command] }>();
const signal = (value: PictureSignal) => emit('send', { type: 'lab-picture-signal', signal: value });

const SIZES = { small: { width: 640, height: 480 }, large: { width: 1280, height: 720 } } as const;
type Size = keyof typeof SIZES;

const video = ref<HTMLVideoElement>();
const size = ref<Size>('small');
const state = ref<SenderState>('off');
const problem = ref('');
const PROBLEMS: Record<SenderProblem, string> = {
  'no-camera': 'The camera did not start. It needs the home certificate (see the setup page).',
  unreachable: 'The phone and the TV could not reach each other on the Wi-Fi.',
};
const sender = new PictureSender(signal, (now, why) => {
  state.value = now;
  problem.value = why ? PROBLEMS[why] : '';
});
const start = () => void sender.start(video.value!, SIZES[size.value]);
function stop() {
  sender.stop();
  state.value = 'off';
}

props.listen(event => {
  if (event.source === 'live-picture') sender.signal(event.signal);
});

// The camera turns off as soon as the page is hidden.
const hidden = () => { if (document.hidden) stop(); };
onMounted(() => document.addEventListener('visibilitychange', hidden));
onBeforeUnmount(() => {
  document.removeEventListener('visibilitychange', hidden);
  stop();
});
</script>

<template>
  <section class="lab">
    <h1>Live picture</h1>
    <p class="hint">This phone's camera goes straight to the TV over the home Wi-Fi. Nothing is recorded or kept.</p>
    <div v-if="state === 'off' || state === 'failed'" class="levers">
      <button type="button" :aria-pressed="size === 'small'" @click="size = 'small'">640 × 480</button>
      <button type="button" :aria-pressed="size === 'large'" @click="size = 'large'">1280 × 720</button>
    </div>
    <button v-if="state === 'off' || state === 'failed'" type="button" class="big" @click="start">Send my camera to the TV</button>
    <button v-else type="button" class="big" @click="stop">Stop</button>
    <p v-if="problem" class="hint">{{ problem }}</p>
    <div v-show="state === 'connecting' || state === 'live'" class="viewfinder none">
      <video ref="video" muted playsinline />
      <span v-if="state === 'live'" class="on-air">The TV can see this</span>
    </div>
    <p v-if="state === 'connecting'" class="hint">Connecting to the TV…</p>
    <p class="hint">To time the delay, press "Time the delay" on the Dev lab page and point this phone at the flashing square so it fills the picture.</p>
  </section>
</template>
