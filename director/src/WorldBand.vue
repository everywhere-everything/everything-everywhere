<script setup lang="ts">
import type { World } from '../../shared/worlds.ts';

// The top of every director page: the page's name inside the family's active world.
defineProps<{ title: string; world: World | undefined }>();
</script>

<template>
  <div class="world-band">
    <span v-if="world" class="emblem" aria-hidden="true">{{ world.emblem }}</span>
    <div>
      <h1>{{ title }}</h1>
      <p v-if="world" class="world-name">{{ world.name }} <small>· {{ world.theme }}</small></p>
    </div>
    <slot />
  </div>
</template>
