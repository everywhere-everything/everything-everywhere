<script setup lang="ts">
import { computed, inject } from 'vue';
import type { Connection } from '../../shared/connection.ts';

// Whether the gamekeeper is on, in plain words. It is on when a model is set up and the storyteller is running:
// only then does anything get spoken in the games or move by itself.
const { link, session, status, send } = inject<Connection>('connection')!;
const keeper = computed(() => status.value?.gamekeeper);
const story = computed(() => status.value?.story);
const hasModel = computed(() => Boolean(keeper.value && (keeper.value.claude !== 'not-set-up' || keeper.value.openai !== 'not-set-up')));
const level = computed<'on' | 'ready' | 'off'>(() => (!hasModel.value ? 'off' : story.value?.mode === 'on' ? 'on' : 'ready'));
const voiceOff = computed(() => session.value?.voice.narrator === 'off');
const teller = computed(() => story.value?.character || 'the storyteller');
</script>

<template>
  <section v-if="status" class="gamekeeper-bar" :class="level" role="status" aria-label="Gamekeeper">
    <p class="state">
      <span class="dot" aria-hidden="true" />
      <strong v-if="level === 'on'">Gamekeeper is ON</strong>
      <strong v-else-if="level === 'ready'">Gamekeeper is OFF</strong>
      <strong v-else>Gamekeeper has no AI key</strong>
    </p>
    <p v-if="level === 'on'" class="hint">
      The storyteller, {{ teller }}, tells the story and speaks in the games.
      <template v-if="voiceOff"> The narrator voice is off, so nothing is spoken: turn it on under Setup.</template>
    </p>
    <p v-else-if="level === 'ready'" class="hint">The storyteller is {{ story?.mode === 'paused' ? 'paused' : 'not running' }}, so nothing is spoken in the games and nothing moves by itself.</p>
    <p v-else class="hint">Add a Claude or OpenAI key under Setup. Until then only plain commands like "start" work, and nothing is spoken in the games.</p>
    <button v-if="level === 'ready'" type="button" :disabled="link !== 'connected'" @click="send({ type: 'story-mode', mode: 'on' })">Turn the storyteller on</button>
    <button v-else-if="level === 'on'" type="button" class="small" :disabled="link !== 'connected'" @click="send({ type: 'story-mode', mode: 'paused' })">Pause it</button>
  </section>
</template>
