<script setup lang="ts">
import type { ActivityEntry, ActivityKind } from '#shared/protocol.ts';

defineProps<{ entries: ActivityEntry[] }>();
const LABELS: Record<ActivityKind, string> = { system: 'Pi', game: 'Game', setup: 'Setup', device: 'Device', voice: 'Voice', music: 'Music', gamekeeper: 'Gamekeeper', lab: 'Lab' };
const today = new Date().toDateString();
function when(at: string): string {
  const date = new Date(at);
  const time = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  return date.toDateString() === today ? time : `${date.toLocaleDateString([], { day: 'numeric', month: 'short' })} ${time}`;
}
</script>

<template>
  <section class="panel activity" aria-labelledby="activity-heading">
    <h2 id="activity-heading">Activity</h2>
    <p v-if="!entries.length" class="hint">Nothing logged yet.</p>
    <ol v-else class="log">
      <li v-for="entry in entries" :key="entry.id">
        <time :datetime="entry.at">{{ when(entry.at) }}</time>
        <span class="kind" :class="entry.kind">{{ LABELS[entry.kind] }}</span>
        <details v-if="entry.detail">
          <summary>{{ entry.message }}</summary>
          <pre class="detail">{{ entry.detail }}</pre>
        </details>
        <span v-else>{{ entry.message }}</span>
      </li>
    </ol>
    <p class="hint">Kept in the Pi's database (the latest 2,000 entries). Model calls show the prompt and the answer; it never records keys, names or what anyone said.</p>
  </section>
</template>
