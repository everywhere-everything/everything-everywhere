<script setup lang="ts">
import { provide, ref } from 'vue';
import { useConnection } from '../../shared/connection.ts';
import Director from './Director.vue';
import Setup from './Setup.vue';

// One page, two routes: /director/ and /director/setup. Both share one socket to the Pi.
type Page = 'director' | 'setup';
const PATHS: Record<Page, string> = { director: '/director/', setup: '/director/setup' };
const pageAt = (): Page => (location.pathname.replace(/\/$/, '').endsWith('/setup') ? 'setup' : 'director');

provide('connection', useConnection());
const page = ref<Page>(pageAt());
function navigate(next: Page) {
  history.pushState(null, '', PATHS[next]);
  page.value = next;
  window.scrollTo(0, 0);
}
window.addEventListener('popstate', () => { page.value = pageAt(); });
</script>

<template>
  <Setup v-if="page === 'setup'" @navigate="navigate" />
  <Director v-else @navigate="navigate" />
</template>
