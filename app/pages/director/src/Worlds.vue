<script setup lang="ts">
import { computed, inject } from 'vue';
import type { Connection } from '#shared/connection.ts';
import WorldPanel from './WorldPanel.vue';
import SongsPanel from './SongsPanel.vue';

// The family's worlds: every game takes place in the active one.
const { link, session, status, send } = inject<Connection>('connection')!;
</script>

<template>
  <div class="layout">
    <WorldPanel v-if="status && session" :worlds="status.worlds" :active="session.world" :places="status.inventory.places" :disabled="link !== 'connected'" @send="send" />
    <SongsPanel
      v-if="status && session && status.music.spotify !== 'not-set-up'"
      :world="session.world" :status="status.music" :setting="session.music" :disabled="link !== 'connected'" @send="send"
    />
    <p v-if="!status || !session" class="status">Connecting to the Pi…</p>
  </div>
</template>
