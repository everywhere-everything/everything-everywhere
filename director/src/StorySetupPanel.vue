<script setup lang="ts">
import { ref, watch } from 'vue';
import type { Command, StoryStatus } from '../../shared/protocol.ts';

// Who the storyteller is and what world it tells about; the campaign itself is written as the family plays.
const props = defineProps<{ story: StoryStatus | undefined; disabled: boolean }>();
const emit = defineEmits<{ send: [command: Command] }>();
const character = ref('');
const setting = ref('');
const ages = ref('');
watch(() => props.story, story => {
  if (!story) return;
  character.value ||= story.character; setting.value ||= story.setting; ages.value ||= story.ages;
}, { immediate: true });
const save = () => emit('send', { type: 'story-setup', character: character.value, setting: setting.value, ages: ages.value });
function restart() {
  if (confirm('Start a new campaign? The story so far is forgotten.')) emit('send', { type: 'story-new' });
}
</script>

<template>
  <section class="panel" aria-labelledby="story-setup-heading">
    <h2 id="story-setup-heading">Storyteller</h2>
    <p class="hint">
      A game master who runs one campaign across the games: the main model writes each chapter, the fast model makes small moves
      during a round. It sees only game events, never names or voices. Its own lines are spoken by ElevenLabs when chosen (never a line with a name); otherwise by Piper.
    </p>
    <form @submit.prevent="save">
      <fieldset :disabled="disabled">
        <label><span>Character</span><input v-model="character" maxlength="60" required></label>
        <label><span>Children's ages</span><input v-model="ages" maxlength="40" required></label>
        <label class="stacked"><span>Notes on the campaign (the world itself is on the Worlds page)</span><textarea v-model="setting" rows="3" maxlength="600" required /></label>
        <div class="levers">
          <button type="submit">Save</button>
          <button type="button" @click="restart">Start a new campaign</button>
        </div>
      </fieldset>
    </form>
    <template v-if="story?.summary">
      <h3>The story so far{{ story.title ? `: ${story.title}` : '' }}</h3>
      <p class="hint">{{ story.summary }}</p>
    </template>
  </section>
</template>
