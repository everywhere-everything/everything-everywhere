<script setup lang="ts">
import type { Command } from '#shared/protocol.ts';
import { LANGUAGES, LANGUAGE_NAMES, type Language } from '#shared/i18n.ts';

// The family's language, for everything the children see and hear; the director's own pages stay in English.
defineProps<{ language: Language; disabled: boolean }>();
const emit = defineEmits<{ send: [command: Command] }>();
</script>

<template>
  <section class="panel language" aria-labelledby="language-heading">
    <h2 id="language-heading">Language</h2>
    <fieldset class="choices" :disabled="disabled" aria-labelledby="language-heading">
      <label v-for="item in LANGUAGES" :key="item">
        <input type="radio" name="language" :checked="language === item" @change="emit('send', { type: 'set-language', language: item })"> {{ LANGUAGE_NAMES[item] }}
      </label>
    </fieldset>
    <p class="hint">The TV, the phones, the room's name, the narrator and listening all use it. The director stays in English.</p>
  </section>
</template>
