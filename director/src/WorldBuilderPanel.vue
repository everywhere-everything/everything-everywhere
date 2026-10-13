<script setup lang="ts">
import { computed, ref } from 'vue';
import type { Command, Status } from '../../shared/protocol.ts';
import type { World } from '../../shared/worlds.ts';
import Dots from './Dots.vue';

// Describe a world the way the children imagine it; the world builder makes it into one for the shelf.
const props = defineProps<{ builder: Status['builder']; worlds: Status['worlds']; active: World; disabled: boolean }>();
const emit = defineEmits<{ send: [command: Command] }>();
const brief = ref('');
const made = computed(() => props.worlds.find(world => world.id === props.builder.last?.worldId));
const build = (change: boolean) => emit('send', { type: 'world-build', brief: brief.value.trim(), change });
</script>

<template>
  <section class="panel builder" aria-labelledby="builder-heading">
    <h2 id="builder-heading">World builder</h2>
    <p class="hint">Write down what the children imagine, in their words: who lives there, what the weather does, what is odd about it. Leave out their names; this goes to the AI.</p>
    <label class="stacked">
      <textarea v-model="brief" rows="4" maxlength="1200" placeholder="A world under the sea where the fish run a bakery, the lamps are jellyfish and every Tuesday it snows sugar…" :disabled="disabled || builder.thinking" />
    </label>
    <div class="levers">
      <button type="button" :disabled="disabled || builder.thinking || !brief.trim()" @click="build(false)">Build a new world</button>
      <button type="button" :disabled="disabled || builder.thinking || !brief.trim()" @click="build(true)">Change {{ active.name }}</button>
    </div>
    <p v-if="builder.thinking" class="hint">Building <Dots label="Building a world" /></p>
    <p v-else-if="builder.error" class="hint warn">{{ builder.error }}</p>
    <article v-if="made && builder.last && !builder.thinking" class="proposal">
      <h3>{{ made.name }} <small>· {{ made.theme }}</small></h3>
      <p>{{ builder.last.why }}</p>
      <button type="button" :disabled="disabled || active.id === made.id" @click="emit('send', { type: 'world-activate', id: made.id })">
        {{ active.id === made.id ? 'You are here' : 'Go there' }}
      </button>
    </article>
  </section>
</template>
