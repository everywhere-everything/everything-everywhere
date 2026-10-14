<script setup lang="ts">
import { computed } from 'vue';
import { describeProfile } from '../../shared/midi-profile.ts';
import type { Command, MidiStatus } from '../../shared/protocol.ts';

// A MIDI keyboard does not say what it has, so the Pi learns it from what is played; this is where to teach it.
const props = defineProps<{ midi: NonNullable<MidiStatus>; disabled: boolean }>();
const emit = defineEmits<{ send: [command: Command] }>();

const learnt = computed(() => describeProfile({ ...props.midi.profile, sound: 'unknown' }));
const SOUND_WORDS = { unknown: 'not answered yet', yes: 'yes', no: 'no' } as const;
</script>

<template>
  <section class="panel" aria-labelledby="midi-heading">
    <h2 id="midi-heading">Music keyboard</h2>
    <p>{{ midi.name }}</p>
    <ul v-if="learnt.length" class="learnt">
      <li v-for="line in learnt" :key="line">{{ line }}</li>
    </ul>
    <p v-else class="empty">Nothing learnt yet.</p>
    <p class="hint">To teach the Pi this keyboard: press its lowest and its highest key, play a few keys softly and hard, turn every knob, fader and wheel, press every button and pad, and step on any pedal. What it finds shows here straight away and is kept.</p>
    <template v-if="midi.output === 'present'">
      <div class="levers"><button type="button" :disabled="disabled" @click="emit('send', { type: 'midi-chime' })">Play a test chime on the keyboard</button></div>
      <fieldset class="choices" :disabled="disabled">
        <legend>Did the keyboard play it? ({{ SOUND_WORDS[midi.profile.sound] }})</legend>
        <label><input type="radio" name="midi-sound" :checked="midi.profile.sound === 'yes'" @change="emit('send', { type: 'midi-sound', sound: 'yes' })"> yes, it has its own sound</label>
        <label><input type="radio" name="midi-sound" :checked="midi.profile.sound === 'no'" @change="emit('send', { type: 'midi-sound', sound: 'no' })"> no</label>
      </fieldset>
    </template>
    <p v-else class="hint">It does not take notes back, so it cannot play sounds from the Pi.</p>
    <div class="levers"><button type="button" :disabled="disabled" @click="emit('send', { type: 'midi-forget' })">Learn again from nothing</button></div>
  </section>
</template>
