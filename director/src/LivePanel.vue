<script setup lang="ts">
import { computed, inject, ref } from 'vue';
import type { Connection } from '../../shared/connection.ts';
import { gameTitle } from '../../shared/worlds.ts';
import CockpitPanel from './CockpitPanel.vue';
import FireflyPanel from './FireflyPanel.vue';

// What is happening on the TV right now, and the levers for the game being played. The story part shows
// only while the gamekeeper runs a story.
const props = defineProps<{ storyOn: boolean }>();
const { link, session, status, send } = inject<Connection>('connection')!;
const disabled = computed(() => link.value !== 'connected');
const playing = computed(() => session.value?.phase === 'playing');
const story = computed(() => (props.storyOn ? status.value?.story : undefined));
const look = computed(() => session.value?.look);
const usual = computed(() => !look.value || (look.value.timeOfDay === 'usual' && look.value.weather === 'clear' && look.value.light === 'neutral' && !look.value.title));
const steer = ref('');
function sendSteer() {
  if (!steer.value.trim()) return;
  send({ type: 'story-steer', text: steer.value.trim() });
  steer.value = '';
}
const time = (at: string) => new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
</script>

<template>
  <section v-if="session" class="panel live" aria-labelledby="live-heading">
    <h2 id="live-heading">Live: {{ gameTitle(session.world, session.game) }}</h2>
    <p class="hint">{{ playing ? 'Playing now.' : session.phase === 'preflight' ? 'Preflight: the spark is going round every device. Play starts by itself.' : 'Waiting to start. Press Start under Tonight.' }}</p>
    <CockpitPanel
      v-if="session.game === 'cockpit'"
      :direction="session.cockpit" :names="session.names" :inventory="status?.inventory"
      :faults="session.plan?.game === 'cockpit' ? session.plan.parameters.faults : undefined"
      :playing="playing" :disabled="disabled" @send="send"
    />
    <FireflyPanel v-else-if="session.game === 'firefly'" :direction="session.firefly" :playing="playing" :disabled="disabled" @send="send" />

    <p class="art">
      <strong>On the TV:</strong>
      {{ usual || !look ? 'the usual look' : [look.timeOfDay, look.weather, look.light].join(' · ') + (look.title ? ` · “${look.title}”` : '') }}
      <button v-if="!usual" type="button" class="small" :disabled="disabled" @click="send({ type: 'art-reset' })">Usual look</button>
    </p>
    <template v-if="story">
      <p v-if="story.chapter"><strong>Chapter {{ story.chapter.number }}: {{ story.chapter.title }}.</strong> {{ story.chapter.goal }}</p>
      <ol v-if="story.lines.length || story.moves.length" class="said">
        <li v-for="line in story.lines.slice(0, 3)" :key="line.at + line.text"><time>{{ time(line.at) }}</time> “{{ line.text }}”</li>
        <li v-for="move in story.moves.slice(0, 3)" :key="move.at + move.text"><time>{{ time(move.at) }}</time> {{ move.text }}</li>
      </ol>
      <form class="steer" @submit.prevent="sendSteer">
        <input v-model="steer" maxlength="200" placeholder="Steer the story: “make it calmer”, “a surprise for the pilot”…" :disabled="disabled">
        <button type="submit" :disabled="disabled || !steer.trim()">Steer</button>
      </form>
    </template>
  </section>
</template>
