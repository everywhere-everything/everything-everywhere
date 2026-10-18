<script setup lang="ts">
import { computed, provide, ref, watchEffect } from 'vue';
import { useConnection } from '#shared/connection.ts';
import WorldBand from './WorldBand.vue';
import Director from './Director.vue';
import Worlds from './Worlds.vue';
import Games from './Games.vue';
import Activity from './Activity.vue';
import Setup from './Setup.vue';
import Dev from './Dev.vue';
import Bench from './flow/Bench.vue';
import LaptopFlash from './LaptopFlash.vue';
import { readySoundOnTouch } from '#shared/tune.ts';
import { roomOf } from '#shared/i18n.ts';
import { directingHello } from './directing.ts';
import { PLANS_UI } from './gamekeeper-ui.ts';

// One page, six routes in the navigation and the flow bench under the Dev lab, sharing one socket to the Pi.
type Page = 'director' | 'worlds' | 'games' | 'activity' | 'setup' | 'dev' | 'flow';
const ALL_PAGES: { page: Page; path: string; label: string }[] = [
  { page: 'director', path: '/director/', label: 'Live' },
  { page: 'worlds', path: '/director/worlds', label: 'Worlds' },
  { page: 'games', path: '/director/games', label: 'Games' },
  { page: 'activity', path: '/director/activity', label: 'Activity' },
  { page: 'setup', path: '/director/setup', label: 'Setup' },
  { page: 'dev', path: '/director/dev', label: 'Dev lab' },
];
const PAGES = ALL_PAGES.filter(item => item.page !== 'games' || PLANS_UI === 'shown');
const ROUTES = [...PAGES, { page: 'flow' as const, path: '/director/flow', label: 'Flow bench' }];
const pageAt = (): Page => {
  const last = location.pathname.replace(/\/$/, '').split('/').pop();
  return ROUTES.find(item => item.page === last)?.page ?? 'director';
};
// The flow bench belongs to the Dev lab, so the Dev lab stays lit in the navigation.
const lit = (item: Page) => item === page.value || (item === 'dev' && page.value === 'flow');

readySoundOnTouch();
const connection = useConnection(directingHello);
provide('connection', connection);
const { session } = connection;
const page = ref<Page>(pageAt());
// The family's room by name once people are listed on the setup page; the director's own pages stay in English.
const title = computed(() => {
  const room = session.value?.people.some(person => person.title === 'in-title') ? roomOf(session.value.people, 'en') : 'Machine room';
  return `${room} director`;
});
watchEffect(() => { document.title = title.value; });
function navigate(next: Page) {
  history.pushState(null, '', ROUTES.find(item => item.page === next)!.path);
  page.value = next;
  window.scrollTo(0, 0);
}
window.addEventListener('popstate', () => { page.value = pageAt(); });
provide('navigate', navigate);
</script>

<template>
  <main>
    <WorldBand :title="title" :world="session?.world">
      <nav class="top-nav" aria-label="Pages">
        <a
          v-for="item in PAGES" :key="item.page" :href="item.path" :aria-current="lit(item.page) ? 'page' : undefined"
          @click.prevent="navigate(item.page)"
        >{{ item.label }}</a>
      </nav>
    </WorldBand>
    <Setup v-if="page === 'setup'" />
    <Worlds v-else-if="page === 'worlds'" />
    <Games v-else-if="page === 'games'" />
    <Activity v-else-if="page === 'activity'" />
    <Dev v-else-if="page === 'dev'" />
    <Bench v-else-if="page === 'flow'" />
    <Director v-else />
    <LaptopFlash v-if="session?.phase === 'preflight' && session.preflight" :session="session" @send="connection.send" />
  </main>
</template>
