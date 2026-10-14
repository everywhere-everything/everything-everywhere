<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { drawMotif, type Motif } from './motif.ts';

// The world's motif drifting behind a header or a waiting screen. It fills its parent, which should be
// positioned; it stays still for those who prefer less motion.
const props = defineProps<{ motif: Motif; ink: string; accent: string }>();
const canvas = ref<HTMLCanvasElement>();
const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
let frame = 0;
let resize: ResizeObserver | undefined;

function paint(time: number) {
  const element = canvas.value;
  const ctx = element?.getContext('2d');
  if (!element || !ctx) return;
  const scale = devicePixelRatio || 1;
  const width = element.clientWidth, height = element.clientHeight;
  if (element.width !== Math.round(width * scale) || element.height !== Math.round(height * scale)) {
    element.width = Math.round(width * scale);
    element.height = Math.round(height * scale);
  }
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.clearRect(0, 0, width, height);
  drawMotif(ctx, props.motif, { ink: props.ink, accent: props.accent }, time, width, height, still ? 'still' : 'moving');
}
const loop = (time: number) => { paint(time); frame = requestAnimationFrame(loop); };

onMounted(() => {
  if (still) {
    paint(20_000);
    resize = new ResizeObserver(() => paint(20_000));
    resize.observe(canvas.value!);
  } else frame = requestAnimationFrame(loop);
});
watch(() => [props.motif, props.ink, props.accent], () => { if (still) paint(20_000); });
onBeforeUnmount(() => { cancelAnimationFrame(frame); resize?.disconnect(); });
</script>

<template>
  <canvas ref="canvas" class="motif-sky" aria-hidden="true" />
</template>

<style>
.motif-sky { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
</style>
