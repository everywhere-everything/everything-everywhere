<script setup lang="ts">
import { computed, inject } from 'vue';
import type { Connection } from '#shared/connection.ts';

// The latest answers to the Dev lab page's buttons: the Pi's (what it did, or why nothing could happen) and the TV's
// own account. The newest is marked, so a press is never met with silence.
const { labEvents } = inject<Connection>('connection')!;
const SHOWN = 3;
const answers = computed(() => labEvents.value
  .flatMap(({ event, at }) => (event.source === 'dev-lab' ? [{ at, text: event.text, kind: event.outcome === 'done' ? 'ok' : 'warn', who: 'Pi' }]
    : event.source === 'tv' ? [{ at, text: event.text, kind: 'ok', who: 'TV' }] : []))
  .slice(0, SHOWN));
</script>

<template>
  <ul class="lab-feedback" role="status" aria-live="polite">
    <li v-for="(answer, i) in answers" :key="answer.at + answer.text" :class="[answer.kind, { newest: i === 0 }]">
      <strong>{{ answer.who }}:</strong> {{ answer.text }}
    </li>
  </ul>
</template>
