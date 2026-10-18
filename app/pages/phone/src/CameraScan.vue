<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { PART_COLOURS } from '#shared/protocol.ts';
import type { PartColour } from '#shared/protocol.ts';
import { useTranslate } from '#shared/i18n-vue.ts';
import { colourName } from '#shared/i18n.ts';
import { averageColour, classifyColour, steady } from './colour.ts';

// Looks at the middle of the camera picture until one part colour holds steady. Frames are read
// on the phone and thrown away: nothing is recorded, stored or sent, only the colour's name.
// `hint` says what to hold up; the cockpit asks for a new part.
// `source` is a camera picture someone else opened (the one going to the TV); without it this opens its own.
const props = defineProps<{ hint?: string; source?: MediaStream }>();
const emit = defineEmits<{ part: [colour: PartColour]; close: [] }>();
const t = useTranslate();
const video = ref<HTMLVideoElement>();
const seen = ref<PartColour | null>(null);
const problem = ref(false);
let stream: MediaStream | undefined;
let timer: ReturnType<typeof setInterval> | undefined;
const history: (PartColour | null)[] = [];
const sample = document.createElement('canvas');
sample.width = sample.height = 24;
const sampleContext = sample.getContext('2d', { willReadFrequently: true })!;

function look() {
  const v = video.value;
  if (!v || !v.videoWidth) return;
  const size = Math.min(v.videoWidth, v.videoHeight) * 0.3;
  sampleContext.drawImage(v, (v.videoWidth - size) / 2, (v.videoHeight - size) / 2, size, size, 0, 0, sample.width, sample.height);
  const [r, g, b] = averageColour(sampleContext.getImageData(0, 0, sample.width, sample.height).data);
  seen.value = classifyColour(r, g, b);
  history.push(seen.value);
  const found = steady(history);
  if (found) emit('part', found);
}

function stop() {
  clearInterval(timer);
  if (!props.source) for (const track of stream?.getTracks() ?? []) track.stop();
  stream = undefined;
}
// The camera turns off as soon as the page is hidden.
const hidden = () => { if (document.hidden) emit('close'); };

onMounted(async () => {
  document.addEventListener('visibilitychange', hidden);
  try {
    stream = props.source ?? await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 320 }, height: { ideal: 240 } }, audio: false });
    video.value!.srcObject = stream;
    await video.value!.play();
    timer = setInterval(look, 100);
  } catch {
    problem.value = true;
  }
});
onBeforeUnmount(() => {
  document.removeEventListener('visibilitychange', hidden);
  stop();
});
</script>

<template>
  <div class="camera">
    <h2 class="scan-title">{{ t('scan.colour.title') }}</h2>
    <ul class="swatches" aria-hidden="true">
      <li v-for="colour in PART_COLOURS" :key="colour" :class="[colour, { seen: seen === colour }]" />
    </ul>
    <p v-if="problem" class="hint">{{ t('camera.failed') }}</p>
    <div v-else class="viewfinder" :class="seen ?? 'none'">
      <video ref="video" muted playsinline />
      <span class="target" aria-hidden="true" />
    </div>
    <p class="hint">{{ seen ? t('camera.looksLike', { colour: colourName(seen) }) : props.hint ?? t('camera.hold') }}</p>
    <button type="button" class="big" @click="emit('close')">{{ t('camera.back') }}</button>
  </div>
</template>
