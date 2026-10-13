<script setup lang="ts">
// Three dots that bounce in turn while something is being worked on; still for those who prefer less motion.
defineProps<{ label: string }>();
</script>

<template>
  <span class="dots" role="status" :aria-label="label"><span /><span /><span /></span>
</template>
