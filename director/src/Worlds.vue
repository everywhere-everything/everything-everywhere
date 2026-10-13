<script setup lang="ts">
import { computed, inject } from 'vue';
import type { Connection } from '../../shared/connection.ts';
import WorldPanel from './WorldPanel.vue';
import SongsPanel from './SongsPanel.vue';
import WorldBuilderPanel from './WorldBuilderPanel.vue';

// The family's worlds: every game takes place in the active one.
const { link, session, status, send } = inject<Connection>('connection')!;
// The world builder needs an AI key; the shelf and the editor work without one.
const aiReady = computed(() => {
  const keeper = status.value?.gamekeeper;
  return Boolean(keeper && (keeper.claude !== 'not-set-up' || keeper.openai !== 'not-set-up'));
});
</script>

<template>
  <div class="layout">
    <WorldPanel v-if="status && session" :worlds="status.worlds" :active="session.world" :places="status.inventory.places" :disabled="link !== 'connected'" @send="send" />
    <WorldBuilderPanel
      v-if="status && session && aiReady" :builder="status.builder" :worlds="status.worlds" :active="session.world" :disabled="link !== 'connected'" @send="send"
    />
    <SongsPanel
      v-if="status && session && status.music.spotify !== 'not-set-up'"
      :world="session.world" :status="status.music" :setting="session.music" :disabled="link !== 'connected'" @send="send"
    />
    <p v-if="!status || !session" class="status">Connecting to the Pi…</p>
  </div>
</template>
