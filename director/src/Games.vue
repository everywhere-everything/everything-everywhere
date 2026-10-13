<script setup lang="ts">
import { inject } from 'vue';
import type { Connection } from '../../shared/connection.ts';
import PlansPanel from './PlansPanel.vue';

// Game plans: each game with its settings, ready to use from the director.
const { link, session, status, send } = inject<Connection>('connection')!;
</script>

<template>
  <div class="layout">
    <PlansPanel v-if="status && session" :plans="status.plans" :active="session.plan" :disabled="link !== 'connected'" @send="send" />
    <p v-else class="status">Connecting to the Pi…</p>
  </div>
</template>
