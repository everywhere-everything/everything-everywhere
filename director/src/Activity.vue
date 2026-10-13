<script setup lang="ts">
import { inject, watch } from 'vue';
import type { Connection } from '../../shared/connection.ts';
import ActivityPanel from './ActivityPanel.vue';

// What the Pi has been doing, a page of its own.
const { link, activity, send } = inject<Connection>('connection')!;
// Ask for the log on every (re)connection; new entries then arrive by themselves.
watch(link, state => { if (state === 'connected') send({ type: 'activity-request' }); }, { immediate: true });
</script>

<template>
  <div class="layout">
    <p v-if="link !== 'connected'" class="status" :class="link" role="status">Connecting to the Pi…</p>
    <ActivityPanel :entries="activity" />
  </div>
</template>
