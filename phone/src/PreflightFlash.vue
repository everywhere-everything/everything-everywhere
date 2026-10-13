<script setup lang="ts">
import { computed, watch } from 'vue';
import { currentPart } from '../../shared/preflight.ts';
import type { Command, Session } from '../../shared/protocol.ts';
import { playTune } from '../../shared/tune.ts';
import MotifSky from '../../shared/MotifSky.vue';
import { useTranslate } from '../../shared/i18n-vue.ts';

// The phone's part of the preflight: when the spark reaches the phones, the screen floods with the world's
// colour, plays the wake-up tune (once the phone has been touched) and buzzes where phones can.
const props = defineProps<{ session: Session }>();
const emit = defineEmits<{ send: [command: Command] }>();

const t = useTranslate();
const part = computed(() => currentPart(props.session.preflight));
const reached = computed(() => {
  const preflight = props.session.preflight;
  const index = preflight?.steps.findIndex(step => step.part === 'phone') ?? -1;
  return preflight !== null && index >= 0 && index <= preflight.step;
});

watch(part, now => {
  if (now === 'phone') {
    playTune();
    navigator.vibrate?.([120, 60, 120, 60, 240]);
    emit('send', { type: 'preflight-ack', part: 'phone' });
  }
  if (now === 'finale') {
    playTune('finale');
    navigator.vibrate?.([400]);
  }
}, { immediate: true });
</script>

<template>
  <section class="preflight" :class="{ flood: part === 'phone' || part === 'finale', reached }" role="status">
    <MotifSky :motif="session.world.motif" :ink="session.world.palette.ink" :accent="session.world.palette.accent" />
    <p class="label">{{ t('preflight.label') }}</p>
    <h1>{{ part === 'finale' ? t('preflight.finale') : part === 'phone' ? t('preflight.sparkCaught') : session.world.name }}</h1>
    <p v-if="!reached">{{ t('preflight.onItsWay') }}</p>
  </section>
</template>
