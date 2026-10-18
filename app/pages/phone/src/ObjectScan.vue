<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { FETCH_OBJECTS } from '#shared/protocol.ts';
import type { FetchObject } from '#shared/protocol.ts';
import { useTranslate } from '#shared/i18n-vue.ts';
import { objectName } from '#shared/i18n.ts';
import { bestObject, fetchObjectFor, steadyObject, topLabel } from './objects.ts';

// Looks at the camera picture until one known object holds steady. Frames are read by a model on the phone
// and thrown away: nothing is recorded, stored or sent, only the object's name.
// `source` is a camera picture someone else opened (the one going to the TV); without it this opens its own.
const props = defineProps<{ source?: MediaStream }>();
const emit = defineEmits<{ object: [object: FetchObject]; close: [] }>();
const t = useTranslate();
const video = ref<HTMLVideoElement>();
const seen = ref<FetchObject | null>(null);
const sees = ref<string | null>(null);
const state = ref<'loading' | 'looking' | 'failed'>('loading');
let stream: MediaStream | undefined;
let timer: ReturnType<typeof setInterval> | undefined;
let stopped = false;
const history: (FetchObject | null)[] = [];

function stop() {
  stopped = true;
  clearInterval(timer);
  if (!props.source) for (const track of stream?.getTracks() ?? []) track.stop();
  stream = undefined;
}
// The camera turns off as soon as the page is hidden.
const hidden = () => { if (document.hidden) emit('close'); };

onMounted(async () => {
  document.addEventListener('visibilitychange', hidden);
  try {
    // The recogniser is large, so it only loads when someone asks to show an object.
    const { FilesetResolver, ObjectDetector } = await import('@mediapipe/tasks-vision');
    const base = `${import.meta.env.BASE_URL}`;
    const files = await FilesetResolver.forVisionTasks(`${base}mediapipe`);
    const detector = await ObjectDetector.createFromOptions(files, {
      baseOptions: { modelAssetPath: `${base}models/efficientdet_lite0.tflite` },
      runningMode: 'VIDEO', scoreThreshold: 0.4, maxResults: 5,
    });
    stream = props.source ?? await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 640 }, height: { ideal: 480 } }, audio: false });
    if (stopped) { stop(); detector.close(); return; }
    video.value!.srcObject = stream;
    await video.value!.play();
    state.value = 'looking';
    timer = setInterval(() => {
      const v = video.value;
      if (!v || !v.videoWidth) return;
      const result = detector.detectForVideo(v, performance.now());
      const detections = result.detections.map(item => ({ label: item.categories[0]?.categoryName ?? '', score: item.categories[0]?.score ?? 0 }));
      seen.value = bestObject(detections);
      sees.value = topLabel(detections);
      history.push(seen.value);
      const found = steadyObject(history);
      if (found) emit('object', found);
    }, 250);
  } catch (error) {
    // Said in the browser's console, so a failure can be traced on the phone.
    console.error('The object recogniser did not start', error);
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
    <h2 class="scan-title">{{ t('scan.object.title') }}</h2>
    <p class="hint">{{ t('scan.object.list') }}</p>
    <ul class="chips">
      <li v-for="object in FETCH_OBJECTS" :key="object" :class="{ seen: seen === object }">{{ objectName(object) }}</li>
    </ul>
    <p v-if="state === 'failed'" class="hint">{{ t('camera.failed') }}</p>
    <p v-else-if="state === 'loading'" class="hint">{{ t('object.loading') }}</p>
    <!-- Always on the page: the camera is connected to it while the recogniser is still loading. -->
    <div v-show="state === 'looking'" class="viewfinder" :class="seen ? 'found' : 'none'">
      <video ref="video" muted playsinline />
    </div>
    <p v-if="state === 'looking'" class="hint">{{ seen ? t('object.looksLike', { object: objectName(seen) }) : t('object.hold') }}</p>
    <p v-if="state === 'looking' && !seen && sees" class="hint">{{ t('object.sees', { label: objectName(fetchObjectFor(sees) ?? sees) }) }}</p>
    <button type="button" class="big" @click="emit('close')">{{ t('camera.back') }}</button>
  </div>
</template>
