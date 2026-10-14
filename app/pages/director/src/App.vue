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
import LaptopFlash from './LaptopFlash.vue';
import { readySoundOnTouch } from '#shared/tune.ts';
import { roomOf } from '#shared/i18n.ts';

// One page, six routes, sharing one socket to the Pi.
type Page = 'director' | 'worlds' | 'games' | 'activity' | 'setup' | 'dev';
const PAGES: { page: Page; path: string; label: string }[] = [
  { page: 'director', path: '/director/', label: 'Live' },
  { page: 'worlds', path: '/director/worlds', label: 'Worlds' },
  { page: 'games', path: '/director/games', label: 'Games' },
  { page: 'activity', path: '/director/activity', label: 'Activity' },
  { page: 'setup', path: '/director/setup', label: 'Setup' },
  { page: 'dev', path: '/director/dev', label: 'Dev lab' },
];
const pageAt = (): Page => {
  const last = location.pathname.replace(/\/$/, '').split('/').pop();
  return PAGES.find(item => item.page === last)?.page ?? 'director';
};

readySoundOnTouch();
// Who is directing from this browser, remembered here only; the Pi hears it again on every reconnect.
const DIRECTING_KEY = 'machine-room.directing';
const remembered = (() => { try { return localStorage.getItem(DIRECTING_KEY) ?? ''; } catch { return ''; } })();
const directing = ref(remembered);
const connection = useConnection(() => ({ type: 'director-who', person: directing.value || null }));
provide('connection', connection);
const { session } = connection;
const page = ref<Page>(pageAt());
// The family's room by name once people are listed on the setup page; the director's own pages stay in English.
const title = computed(() => {
  const room = session.value?.people.some(person => person.title === 'in-title') ? roomOf(session.value.people, 'en') : 'Machine room';
  return `${room} director`;
});
watchEffect(() => { document.title = title.value; });
const people = computed(() => session.value?.people ?? []);
// A name taken off the people list no longer counts.
const chosen = computed(() => people.value.find(person => person.name === directing.value)?.name ?? '');
function direct(name: string) {
  directing.value = name;
  try { localStorage.setItem(DIRECTING_KEY, name); } catch { /* remembered for this visit only */ }
  connection.send({ type: 'director-who', person: name || null });
}
function navigate(next: Page) {
  history.pushState(null, '', PAGES.find(item => item.page === next)!.path);
  page.value = next;
  window.scrollTo(0, 0);
}
window.addEventListener('popstate', () => { page.value = pageAt(); });
</script>

<template>
  <main>
    <WorldBand :title="title" :world="session?.world">
      <nav class="top-nav" aria-label="Pages">
        <a
          v-for="item in PAGES" :key="item.page" :href="item.path" :aria-current="page === item.page ? 'page' : undefined"
          @click.prevent="navigate(item.page)"
        >{{ item.label }}</a>
      </nav>
      <label v-if="people.length" class="directing">
        <span>Directing</span>
        <select :value="chosen" @change="direct(($event.target as HTMLSelectElement).value)">
          <option value="">choose who</option>
          <option v-for="person in people" :key="person.name" :value="person.name">{{ person.name }}</option>
        </select>
      </label>
    </WorldBand>
    <Setup v-if="page === 'setup'" />
    <Worlds v-else-if="page === 'worlds'" />
    <Games v-else-if="page === 'games'" />
    <Activity v-else-if="page === 'activity'" />
    <Dev v-else-if="page === 'dev'" />
    <Director v-else />
    <LaptopFlash v-if="session?.phase === 'preflight' && session.preflight" :session="session" @send="connection.send" />
  </main>
</template>
