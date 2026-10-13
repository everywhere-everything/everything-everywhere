<script setup lang="ts">
import { computed } from 'vue';
import { qrPath } from './qr.ts';

const props = defineProps<{ text: string }>();
const code = computed(() => qrPath(props.text));
</script>

<template>
  <svg class="qr" :viewBox="`-4 -4 ${code.size + 8} ${code.size + 8}`" role="img" :aria-label="`QR code for ${text}`" shape-rendering="crispEdges">
    <rect x="-4" y="-4" :width="code.size + 8" :height="code.size + 8" fill="#fff" />
    <path :d="code.path" fill="#000" />
  </svg>
  <p class="url"><a :href="text">{{ text }}</a></p>
</template>
