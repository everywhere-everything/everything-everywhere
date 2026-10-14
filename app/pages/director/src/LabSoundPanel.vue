<script setup lang="ts">
import LabFeedback from './LabFeedback.vue';
import { computed, ref } from 'vue';
import { LANGUAGES, LANGUAGE_NAMES, type Language } from '#shared/i18n.ts';
import { PHRASES } from '#shared/phrases.ts';
import type { Command, Session, VoiceEngine } from '#shared/protocol.ts';

// The preflight on its own, the tunes, and every narrator sentence in either language and voice, played on the TV.
const props = defineProps<{ session: Session; disabled: boolean }>();
const emit = defineEmits<{ send: [command: Command] }>();

// Chosen here for the lab only; the family's own language and voice stay as they are.
const language = ref<Language>(props.session.language);
const engine = ref<VoiceEngine>(props.session.voice.engine);
const phrases = computed(() => Object.entries(PHRASES[language.value]));
const phrase = ref(Object.keys(PHRASES[language.value])[0]);
const speak = (id: string) => emit('send', { type: 'lab-sound', sound: { kind: 'phrase', id, language: language.value, engine: engine.value } });
</script>

<template>
  <section class="panel" aria-labelledby="lab-sound-heading">
    <h2 id="lab-sound-heading">Preflight and sound</h2>
    <div class="levers">
      <button type="button" :disabled="disabled" @click="emit('send', { type: 'start' })">
        {{ session.phase === 'preflight' ? 'Skip the rest' : 'Run the preflight' }}
      </button>
      <button type="button" :disabled="disabled" @click="emit('send', { type: 'lab-sound', sound: { kind: 'tune' } })">Wake-up tune</button>
      <button type="button" :disabled="disabled" @click="emit('send', { type: 'lab-sound', sound: { kind: 'finale' } })">Finale</button>
    </div>
    <fieldset class="choices" :disabled="disabled">
      <legend>Narrator language</legend>
      <label v-for="item in LANGUAGES" :key="item">
        <input v-model="language" type="radio" name="lab-language" :value="item"> {{ LANGUAGE_NAMES[item] }}
      </label>
    </fieldset>
    <fieldset class="choices" :disabled="disabled">
      <legend>Voice</legend>
      <label><input v-model="engine" type="radio" name="lab-engine" value="elevenlabs"> ElevenLabs</label>
      <label><input v-model="engine" type="radio" name="lab-engine" value="piper"> Piper</label>
    </fieldset>
    <label class="assign">
      <span>Sentence</span>
      <select v-model="phrase" class="sentence" :disabled="disabled">
        <option v-for="[id, words] in phrases" :key="id" :value="id">{{ words }}</option>
      </select>
    </label>
    <div class="levers">
      <button type="button" :disabled="disabled" @click="speak(phrase)">Speak on the TV</button>
    </div>
    <p class="hint">The preflight runs through every device as before a round, then returns to the lab instead of starting one. Music starts with it as usual when music comes with each round. The narrator speaks here even when it is off for play; ElevenLabs falls back to Piper when it is not set up.</p>
    <LabFeedback />
  </section>
</template>
