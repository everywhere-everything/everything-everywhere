<script setup lang="ts">
import type { World } from '../../shared/worlds.ts';
import MotifSky from '../../shared/MotifSky.vue';

// The top of every director page: the page's name inside the family's active world, under its sky.
defineProps<{ title: string; world: World | undefined }>();
</script>

<template>
  <div class="world-band">
    <MotifSky v-if="world" :motif="world.motif" :ink="world.palette.ink" :accent="world.palette.accent" />
    <div class="world-title">
      <h1>{{ title }}</h1>
      <p v-if="world" class="world-name">{{ world.name }} <small>· {{ world.theme }}</small></p>
    </div>
    <slot />
  </div>
</template>
