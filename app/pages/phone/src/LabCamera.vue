<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import type { PhoneReport } from '#shared/lab.ts';
import { averageColour, classifyColour } from './colour.ts';
import { fetchObjectFor, topLabel } from './objects.ts';

// The camera in the lab: every reading goes to the TV, not only a steady one as in the games. Frames are read on the
// phone and thrown away; only the colour or the detector's word for what it sees is sent.
const props = defineProps<{ mode: 'colour' | 'object' }>();
const emit = defineEmits<{ report: [report: PhoneReport]; close: [] }>();
const video = ref<HTMLVideoElement>();
const seen = ref('');
const state = ref<'loading' | 'looking' | 'failed'>('loading');
let stream: MediaStream | undefined;
let timer: ReturnType<typeof setInterval> | undefined;
let stopped = false;
let closeDetector = () => {};
const sample = document.createElement('canvas');
sample.width = sample.height = 24;
const sampleContext = sample.getContext('2d', { willReadFrequently: true })!;

function lookForColour() {
  const v = video.value;
  if (!v || !v.videoWidth) return;
  const size = Math.min(v.videoWidth, v.videoHeight) * 0.3;
  sampleContext.drawImage(v, (v.videoWidth - size) / 2, (v.videoHeight - size) / 2, size, size, 0, 0, sample.width, sample.height);
  const rgb = averageColour(sampleContext.getImageData(0, 0, sample.width, sample.height).data).map(Math.round) as [number, number, number];
  const colour = classifyColour(...rgb);
  seen.value = colour ?? `rgb(${rgb.join(', ')})`;
  emit('report', { kind: 'colour', colour, rgb });
}

async function objectLooker(): Promise<() => void> {
  // The recogniser is large, so it only loads when the lab asks for objects.
  const { FilesetResolver, ObjectDetector } = await import('@mediapipe/tasks-vision');
  const base = `${import.meta.env.BASE_URL}`;
  const files = await FilesetResolver.forVisionTasks(`${base}mediapipe`);
  const detector = await ObjectDetector.createFromOptions(files, {
    baseOptions: { modelAssetPath: `${base}models/efficientdet_lite0.tflite` }, runningMode: 'VIDEO', scoreThreshold: 0.3, maxResults: 5,
  });
  closeDetector = () => detector.close();
  return () => {
    const v = video.value;
    if (!v || !v.videoWidth) return;
    const detections = detector.detectForVideo(v, performance.now()).detections
      .map(item => ({ label: item.categories[0]?.categoryName ?? '', score: item.categories[0]?.score ?? 0 }));
    const label = topLabel(detections);
    const score = detections.reduce((best, item) => Math.max(best, item.score), 0);
    seen.value = label ? `${label} (${Math.round(score * 100)}%)` : 'nothing';
    emit('report', { kind: 'object', label, object: label ? fetchObjectFor(label) : null, score });
  };
}

function stop() {
  stopped = true;
  clearInterval(timer);
  for (const track of stream?.getTracks() ?? []) track.stop();
  stream = undefined;
  closeDetector();
}
// The camera turns off as soon as the page is hidden.
const hidden = () => { if (document.hidden) emit('close'); };

onMounted(async () => {
  document.addEventListener('visibilitychange', hidden);
  try {
    const look = props.mode === 'colour' ? lookForColour : await objectLooker();
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 640 }, height: { ideal: 480 } }, audio: false });
    if (stopped) { stop(); return; }
    video.value!.srcObject = stream;
    await video.value!.play();
    state.value = 'looking';
    timer = setInterval(look, props.mode === 'colour' ? 300 : 400);
  } catch {
    state.value = 'failed';
  }
});
onBeforeUnmount(() => {
  document.removeEventListener('visibilitychange', hidden);
  stop();
});
</script>

<template>
  <div class="lab-camera">
    <p v-if="state === 'failed'" class="hint">The camera did not start. It needs the home certificate (see the setup page).</p>
    <p v-else-if="state === 'loading'" class="hint">Starting the camera…</p>
    <div v-show="state === 'looking'" class="viewfinder none">
      <video ref="video" muted playsinline />
      <span v-if="mode === 'colour'" class="target" aria-hidden="true" />
    </div>
    <p v-if="state === 'looking'">Sees: {{ seen || '…' }}</p>
  </div>
</template>
