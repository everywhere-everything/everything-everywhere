<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import type { ThingStep } from '#shared/protocol.ts';
import { useTranslate } from '#shared/i18n-vue.ts';
import { objectName } from '#shared/i18n.ts';
import { readLine, steadyRow } from './row.ts';

// Watches things lined up in front of the camera and sends the row each time it settles into a new one, so the
// children can rearrange it while the song plays. Frames are read by a model on the phone and thrown away:
// nothing is recorded, stored or sent but the kinds of sound in their order.
const emit = defineEmits<{ row: [steps: ThingStep[]]; close: [] }>();
const t = useTranslate();
const video = ref<HTMLVideoElement>();
const line = ref<{ step: ThingStep; label: string | null }[]>([]);
const sent = ref('');
const state = ref<'loading' | 'looking' | 'failed'>('loading');
let stream: MediaStream | undefined;
let timer: ReturnType<typeof setInterval> | undefined;
let stopped = false;
const history: ThingStep[][] = [];

function stop() {
  stopped = true;
  clearInterval(timer);
  for (const track of stream?.getTracks() ?? []) track.stop();
  stream = undefined;
}
// The camera turns off as soon as the page is hidden.
const hidden = () => { if (document.hidden) emit('close'); };

onMounted(async () => {
  document.addEventListener('visibilitychange', hidden);
  try {
    const { FilesetResolver, ObjectDetector } = await import('@mediapipe/tasks-vision');
    const base = `${import.meta.env.BASE_URL}`;
    const files = await FilesetResolver.forVisionTasks(`${base}mediapipe`);
    const detector = await ObjectDetector.createFromOptions(files, {
      baseOptions: { modelAssetPath: `${base}models/efficientdet_lite0.tflite` },
      runningMode: 'VIDEO', scoreThreshold: 0.35, maxResults: 12,
    });
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 960 }, height: { ideal: 540 } }, audio: false });
    if (stopped) { stop(); detector.close(); return; }
    video.value!.srcObject = stream;
    await video.value!.play();
    state.value = 'looking';
    timer = setInterval(() => {
      const v = video.value;
      if (!v || !v.videoWidth) return;
      const result = detector.detectForVideo(v, performance.now());
      line.value = readLine(result.detections.map(item => ({
        label: item.categories[0]?.categoryName ?? '', score: item.categories[0]?.score ?? 0,
        left: (item.boundingBox?.originX ?? 0) / v.videoWidth, width: (item.boundingBox?.width ?? 0) / v.videoWidth,
      })));
      history.push(line.value.map(item => item.step));
      if (history.length > 20) history.shift();
      const row = steadyRow(history);
      if (row && row.join(' ') !== sent.value) {
        sent.value = row.join(' ');
        emit('row', row);
      }
    }, 250);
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
  <div class="camera">
    <h2 class="scan-title">{{ t('row.title') }}</h2>
    <p class="hint">{{ t('row.how') }}</p>
    <p v-if="state === 'failed'" class="hint">{{ t('camera.failed') }}</p>
    <p v-else-if="state === 'loading'" class="hint">{{ t('object.loading') }}</p>
    <div v-else class="viewfinder" :class="line.length ? 'found' : 'none'">
      <video ref="video" muted playsinline />
    </div>
    <ol v-if="state === 'looking'" class="chips row" :aria-label="t('row.sees')">
      <li v-for="(item, i) in line" :key="i" :class="{ rest: item.step === 'rest' }">{{ item.label ? objectName(item.label) : '·' }}</li>
    </ol>
    <p v-if="state === 'looking'" class="hint">{{ line.length ? (sent ? t('row.playing') : t('row.hold')) : t('row.empty') }}</p>
    <button type="button" class="big" @click="emit('close')">{{ t('camera.back') }}</button>
  </div>
</template>
