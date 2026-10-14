<script setup lang="ts">
import { ref } from 'vue';
import { BAND_SLOTS, MAX_ROW, SONG_COLOURS, SONG_PARTS, THING_SLOTS, THING_SOUNDS } from '#shared/protocol.ts';
import type { BandSlot, Command, MusicBoxDirection, ThingSlot, ThingStep } from '#shared/protocol.ts';

// The conductor's levers: the song's colour and part, who in the band plays, and things to bring in.
defineProps<{ direction: MusicBoxDirection; playing: boolean; disabled: boolean }>();
const emit = defineEmits<{ send: [command: Command] }>();
const SLOT_NAMES: Record<BandSlot, string> = { beat: 'Beat', bass: 'Bass', chords: 'Chords', tune: 'Tune', 'thing-1': 'Thing 1', 'thing-2': 'Thing 2' };
const MOODS = { red: 'fast and loud', yellow: 'bright and bouncy', green: 'woody and swinging', blue: 'slow and dreamy' } as const;
// A row set by hand, for when no phone reads one: the same as things lined up in front of a camera.
const draft = ref<ThingStep[]>([]);
const add = (step: ThingStep) => { if (draft.value.length < MAX_ROW) draft.value = [...draft.value, step]; };
function play(slot: ThingSlot) {
  emit('send', { type: 'music-box-row', slot, steps: draft.value });
  draft.value = [];
}
const rowText = (row: ThingStep[] | null) => (row ? row.join(' ') : 'empty');
</script>

<template>
  <div class="live-game">
    <fieldset class="colours" :disabled="disabled">
      <legend>Colour of the song</legend>
      <label v-for="colour in SONG_COLOURS" :key="colour">
        <input type="radio" name="song-colour" :checked="direction.colour === colour" @change="emit('send', { type: 'music-box-colour', colour })">
        <span class="swatch" :class="colour" aria-hidden="true" />{{ colour }}, {{ MOODS[colour] }}
      </label>
    </fieldset>
    <fieldset class="colours" :disabled="disabled">
      <legend>Part</legend>
      <label v-for="part in SONG_PARTS" :key="part">
        <input type="radio" name="song-part" :checked="direction.part === part" @change="emit('send', { type: 'music-box-part', part })">
        {{ part }}
      </label>
    </fieldset>
    <div class="levers">
      <button
        v-for="slot in BAND_SLOTS" :key="slot" type="button" :aria-pressed="direction.slots[slot] === 'on'" :disabled="disabled"
        @click="emit('send', { type: 'music-box-slot', slot, state: direction.slots[slot] === 'on' ? 'off' : 'on' })"
      >
        {{ SLOT_NAMES[slot] }}{{ (slot === 'thing-1' || slot === 'thing-2') && direction.things[slot] ? `: ${rowText(direction.things[slot])}` : '' }}
      </button>
    </div>
    <div class="levers">
      <button v-for="sound in THING_SOUNDS" :key="sound" type="button" :disabled="disabled || !playing" @click="emit('send', { type: 'music-box-thing', sound })">
        Bring in a {{ sound }}
      </button>
      <button v-for="slot in THING_SLOTS" :key="slot" type="button" :disabled="disabled || !direction.things[slot]" @click="emit('send', { type: 'music-box-clear', slot })">
        Let {{ SLOT_NAMES[slot].toLowerCase() }} go
      </button>
    </div>
    <fieldset class="row-builder" :disabled="disabled">
      <legend>Make a row: {{ draft.length ? draft.join(' ') : 'add things in order' }}</legend>
      <div class="levers">
        <button v-for="sound in THING_SOUNDS" :key="sound" type="button" @click="add(sound)">{{ sound }}</button>
        <button type="button" @click="add('rest')">gap</button>
        <button type="button" :disabled="!draft.length" @click="draft = []">Clear</button>
      </div>
      <div class="levers">
        <button v-for="slot in THING_SLOTS" :key="slot" type="button" :disabled="!draft.some(step => step !== 'rest')" @click="play(slot)">
          Play as {{ SLOT_NAMES[slot].toLowerCase() }}
        </button>
      </div>
    </fieldset>
    <p class="hint">Every change is heard from the next bar. A new thing plays once straight away, then joins the song. A row plays one step per eighth note, left to right, and loops; the phones read rows from things lined up in front of their cameras.</p>
  </div>
</template>
