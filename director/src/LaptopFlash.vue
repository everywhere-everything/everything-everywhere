<script setup lang="ts">
import { computed, onBeforeUnmount, watch } from 'vue';
import { currentPart } from '../../shared/preflight.ts';
import type { Command, Session } from '../../shared/protocol.ts';
import { translate } from '../../shared/i18n.ts';
import { playTune } from '../../shared/tune.ts';
import MotifSky from '../../shared/MotifSky.vue';

// The laptop's part of the preflight, at the same moment as every other device: the page floods with the
// world's colour and plays the wake-up tune. A page in a hidden tab cannot show anything, so it stays silent
// and the preflight report says so.
const props = defineProps<{ session: Session }>();
const emit = defineEmits<{ send: [command: Command] }>();

const part = computed(() => currentPart(props.session.preflight));
const text = (key: 'preflight.label' | 'preflight.finale' | 'preflight.sparkCaught') => translate(props.session.language, key);
const title = document.title;

watch(part, now => {
  if (now === 'together') {
    document.title = `✦ ${text('preflight.label')}`;
    if (document.visibilityState === 'visible') {
      playTune();
      emit('send', { type: 'preflight-ack', part: 'laptop' });
    }
  }
  if (now === 'finale') playTune('finale');
}, { immediate: true });
onBeforeUnmount(() => { document.title = title; });
</script>

<template>
  <section class="laptop-flash" role="status">
    <MotifSky :motif="session.world.motif" :ink="session.world.palette.ink" :accent="session.world.palette.accent" />
    <p class="label">{{ text('preflight.label') }}</p>
    <h1>{{ part === 'finale' ? text('preflight.finale') : text('preflight.sparkCaught') }}</h1>
  </section>
</template>

<style scoped>
.laptop-flash { position: fixed; inset: 0; z-index: 100; display: flex; flex-direction: column; justify-content: center; align-items: center; gap: 8px; text-align: center; background: var(--accent); color: var(--paper); animation: laptop-pulse 600ms ease-in-out infinite alternate; }
.laptop-flash > :not(canvas) { position: relative; }
.label { margin: 0; text-transform: uppercase; letter-spacing: 0.2em; font-weight: bold; }
h1 { margin: 0; font-size: 56px; }
@keyframes laptop-pulse { to { background: color-mix(in srgb, var(--accent) 70%, var(--paper)); } }
@media (prefers-reduced-motion: reduce) { .laptop-flash { animation: none; } }
</style>
