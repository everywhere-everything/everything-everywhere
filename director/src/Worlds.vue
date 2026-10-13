<script setup lang="ts">
import { inject } from 'vue';
import type { Connection } from '../../shared/connection.ts';
import WorldPanel from './WorldPanel.vue';

// The family's worlds: every game takes place in the active one.
const { link, session, status, send } = inject<Connection>('connection')!;
</script>

<template>
  <div class="layout">
    <WorldPanel v-if="status && session" :worlds="status.worlds" :active="session.world" :places="status.inventory.places" :disabled="link !== 'connected'" @send="send" />
    <p v-else class="status">Connecting to the Pi…</p>
  </div>
</template>
