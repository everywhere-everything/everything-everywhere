<script setup lang="ts">
import { computed, inject, ref } from 'vue';
import type { Connection } from '../../shared/connection.ts';
import { gameTitle } from '../../shared/worlds.ts';
import type { Command, Look, StoryMode, StoryStatus } from '../../shared/protocol.ts';

// The storyteller during play: run or pause it, see what it said and did, and steer it with a sentence.
const props = defineProps<{ story: StoryStatus; look: Look; disabled: boolean }>();
const { session } = inject<Connection>('connection')!;
const emit = defineEmits<{ send: [command: Command] }>();
const steer = ref('');
const MODES: { mode: StoryMode; label: string }[] = [{ mode: 'on', label: 'Run' }, { mode: 'paused', label: 'Pause' }, { mode: 'off', label: 'Off' }];
function sendSteer() {
  if (!steer.value.trim()) return;
  emit('send', { type: 'story-steer', text: steer.value.trim() });
  steer.value = '';
}
const usual = computed(() => props.look.timeOfDay === 'usual' && props.look.weather === 'clear' && props.look.light === 'neutral' && !props.look.title);
const time = (at: string) => new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
</script>

<template>
  <section class="panel story" aria-labelledby="story-heading">
    <h2 id="story-heading">Storyteller{{ story.title ? `: ${story.title}` : '' }}</h2>
    <div class="levers" role="group" aria-label="Storyteller">
      <button v-for="item in MODES" :key="item.mode" type="button" :aria-pressed="story.mode === item.mode" :disabled="disabled"
        @click="emit('send', { type: 'story-mode', mode: item.mode })">{{ item.label }}</button>
    </div>
    <p v-if="story.chapter">
      <strong>Chapter {{ story.chapter.number }}: {{ story.chapter.title }}</strong> ({{ gameTitle(session?.world, story.chapter.game) }})<br>
      {{ story.chapter.goal }}
    </p>
    <p v-else class="hint">{{ story.mode === 'on' ? 'Writing the first chapter…' : `${story.character} runs a campaign across the games. Press Run to begin.` }}</p>
    <p class="art">
      <strong>Art director:</strong>
      {{ usual ? 'the usual look' : [look.timeOfDay, look.weather, look.light].join(' · ') + (look.title ? ` · “${look.title}”` : '') }}
      <template v-if="story.chapter?.art">
        <template v-if="story.chapter.art.playlist"> · music “{{ story.chapter.art.playlist.name }}”</template>
        <span class="hint"> ({{ story.chapter.art.why }})</span>
      </template>
      <button v-if="!usual" type="button" class="small" :disabled="disabled" @click="emit('send', { type: 'art-reset' })">Usual look</button>
    </p>
    <p v-if="story.thinking" class="hint">{{ story.character }} is thinking…</p>
    <form class="steer" @submit.prevent="sendSteer">
      <input v-model="steer" maxlength="200" placeholder="Steer the story: “make it calmer”, “a surprise for the pilot”…" :disabled="disabled">
      <button type="submit" :disabled="disabled || !steer.trim()">Steer</button>
    </form>
    <ul v-if="story.steering.length" class="hint notes"><li v-for="note in story.steering" :key="note">{{ note }}</li></ul>
    <div class="levers"><button type="button" class="small" :disabled="disabled || story.thinking" @click="emit('send', { type: 'story-next' })">Write the next chapter now</button></div>
    <h3 v-if="story.lines.length">Said</h3>
    <ol class="said"><li v-for="line in story.lines.slice(0, 4)" :key="line.at + line.text"><time>{{ time(line.at) }}</time> “{{ line.text }}”</li></ol>
    <h3 v-if="story.moves.length">Did</h3>
    <ol class="said"><li v-for="move in story.moves.slice(0, 4)" :key="move.at + move.text"><time>{{ time(move.at) }}</time> {{ move.text }}</li></ol>
  </section>
</template>
