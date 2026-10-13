<script setup lang="ts">
import { computed } from 'vue';
import type { Command, EngineState, VoiceSetting, VoiceStatus } from '../../shared/protocol.ts';
import { LANGUAGES, LANGUAGE_NAMES, type Language } from '../../shared/i18n.ts';

const props = defineProps<{ language: Language; setting: VoiceSetting; status: VoiceStatus | undefined; disabled: boolean }>();
const emit = defineEmits<{ send: [command: Command] }>();

const LABELS: Record<EngineState, string> = { ready: 'ready', missing: 'not installed', 'not-set-up': 'not set up', failing: 'failing, using Piper' };
const engines = computed(() => [
  { name: 'ElevenLabs', state: props.status?.elevenlabs },
  { name: 'Piper', state: props.status?.piper },
  { name: 'Listening', state: props.status?.whisper },
]);
// Plays on this laptop, in the voice the TV would use.
const test = () => void new Audio('/voice/phrase/voice-test').play().catch(() => {});
</script>

<template>
  <section class="panel" aria-labelledby="voice-heading">
    <h2 id="voice-heading">Voice</h2>
    <fieldset class="choices" :disabled="disabled">
      <legend>Language of the phones, the TV and the narrator</legend>
      <label v-for="item in LANGUAGES" :key="item">
        <input type="radio" name="language" :checked="language === item" @change="emit('send', { type: 'set-language', language: item })"> {{ LANGUAGE_NAMES[item] }}
      </label>
    </fieldset>
    <fieldset class="choices" :disabled="disabled">
      <legend>Narrator on the TV</legend>
      <label><input type="radio" name="narrator" :checked="setting.narrator === 'on'" @change="emit('send', { type: 'voice-narrator', narrator: 'on' })"> on</label>
      <label><input type="radio" name="narrator" :checked="setting.narrator === 'off'" @change="emit('send', { type: 'voice-narrator', narrator: 'off' })"> off</label>
    </fieldset>
    <fieldset class="choices" :disabled="disabled">
      <legend>Voice</legend>
      <label><input type="radio" name="engine" :checked="setting.engine === 'elevenlabs'" @change="emit('send', { type: 'voice-engine', engine: 'elevenlabs' })"> ElevenLabs</label>
      <label><input type="radio" name="engine" :checked="setting.engine === 'piper'" @change="emit('send', { type: 'voice-engine', engine: 'piper' })"> Piper</label>
    </fieldset>
    <div class="levers"><button type="button" :disabled="disabled" @click="test">Listen to a test sentence here</button></div>
    <dl>
      <template v-for="engine in engines" :key="engine.name">
        <dt>{{ engine.name }}</dt>
        <dd :class="engine.state === 'ready' ? 'ok' : engine.state === 'failing' ? 'warn' : 'unknown'">{{ engine.state ? LABELS[engine.state] : 'unknown' }}</dd>
      </template>
      <dt>Last heard</dt>
      <dd :class="status?.heard ? 'ok' : 'unknown'">{{ status?.heard ? `“${status.heard.text || '…'}” (${status.heard.secondsAgo} s ago)` : 'nothing yet' }}</dd>
    </dl>
    <p class="hint">ElevenLabs (cloud) gets the game's fixed sentences and the storyteller's lines, never one with a name; Piper speaks on the Pi, including names. Listening is whisper.cpp on the Pi.</p>
    <p class="hint">To test the microphone, hold a controller's mute button at the TV and speak in the chosen language. What was heard shows here and on the TV for a minute, and is not kept.</p>
  </section>
</template>
