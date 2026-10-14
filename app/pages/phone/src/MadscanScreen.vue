<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import type { Command, Seat } from '#shared/protocol.ts';
import type { PictureSignal } from '#shared/lab.ts';
import type { GrabOutcome, MadscanDirection } from '#shared/madscan.ts';
import { useTranslate } from '#shared/i18n-vue.ts';
import { PictureSender, type SenderProblem, type SenderState } from './picture-sender.ts';

// Madscan on a phone. The searcher's phone shows its camera and sends it to the TV, which alone knows where the eggs
// are: this phone never shows the list. The camera is on only during a round, once a parent allows it on the setup
// page, after the searcher turns it on, and it stops when the page is hidden or the round ends (decision 91).
const props = defineProps<{ madscan: MadscanDirection; seat: Seat; playing: boolean; listen: (listener: (signal: PictureSignal) => void) => void }>();
const emit = defineEmits<{ send: [command: Command] }>();
const t = useTranslate();

const SIZE = { width: 640, height: 480 };
const OUTCOME_MS = 1600;
const searcher = computed(() => props.madscan.searcher === props.seat);
const allowed = computed(() => props.playing && searcher.value && props.madscan.camera === 'allowed');
const video = ref<HTMLVideoElement>();
const state = ref<SenderState>('off');
const problem = ref<SenderProblem | null>(null);
const sender = new PictureSender(signal => emit('send', { type: 'madscan-signal', signal }), (now, why) => {
  state.value = now;
  problem.value = why;
});
props.listen(signal => sender.signal(signal));

const cameraOn = () => void sender.start(video.value!, SIZE);
function cameraOff() {
  sender.stop();
  state.value = 'off';
}
watch(allowed, now => { if (!now) cameraOff(); });

// What the TV made of the latest grab, shown for a moment with a buzz where phones can.
const outcome = ref<GrabOutcome>();
let clear: ReturnType<typeof setTimeout> | undefined;
watch(() => props.madscan.grab?.n, () => {
  const grab = props.madscan.grab;
  if (!grab || !searcher.value) return;
  outcome.value = grab.outcome;
  navigator.vibrate?.(grab.outcome === 'found' ? [80, 60, 80] : [200]);
  clearTimeout(clear);
  clear = setTimeout(() => { outcome.value = undefined; }, OUTCOME_MS);
});

const count = computed(() => t('madscan.count', { found: props.madscan.found.length, total: props.madscan.placements.length }));
const hidden = () => { if (document.hidden) cameraOff(); };
onMounted(() => document.addEventListener('visibilitychange', hidden));
onBeforeUnmount(() => {
  document.removeEventListener('visibilitychange', hidden);
  clearTimeout(clear);
  cameraOff();
});
</script>

<template>
  <section class="madscan">
    <h1>{{ t('madscan.title') }}</h1>
    <template v-if="!searcher">
      <p class="hint">{{ t('madscan.sitter') }}</p>
      <p v-if="playing" class="count">{{ count }}</p>
    </template>
    <template v-else>
      <p v-if="state === 'off' || state === 'failed'" class="hint">{{ t('madscan.searcher') }}</p>
      <p v-if="madscan.outOfBounds.length" class="hint">{{ t('madscan.outOfBounds', { places: madscan.outOfBounds.join(', ') }) }}</p>
      <p v-if="!playing" class="hint">{{ t('madscan.waiting') }}</p>
      <p v-else-if="madscan.camera !== 'allowed'" class="hint">{{ t('madscan.notAllowed') }}</p>
      <template v-else>
        <button v-if="state === 'off' || state === 'failed'" type="button" class="big" @click="cameraOn">{{ t('madscan.cameraOn') }}</button>
        <p v-if="problem" class="hint">{{ problem === 'no-camera' ? t('madscan.noCamera') : t('madscan.failed') }}</p>
      </template>
      <div v-show="state === 'starting' || state === 'connecting' || state === 'live'" class="viewfinder">
        <video ref="video" muted playsinline />
        <span v-if="state === 'live'" class="on-air">{{ t('madscan.onAir') }}</span>
      </div>
      <p v-if="state === 'connecting'" class="hint">{{ t('madscan.connecting') }}</p>
      <template v-if="state === 'live'">
        <p v-if="outcome" class="result" :class="outcome === 'found' ? 'fixed' : 'nothing'">{{ outcome === 'found' ? t('madscan.found') : t('madscan.nothing') }}</p>
        <button type="button" class="big grab" @click="emit('send', { type: 'madscan-grab' })">{{ t('madscan.grab') }}</button>
        <p class="count">{{ count }}</p>
        <button type="button" class="link" @click="cameraOff">{{ t('madscan.cameraOff') }}</button>
      </template>
    </template>
  </section>
</template>
