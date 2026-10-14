<script setup lang="ts">
import LabFeedback from './LabFeedback.vue';
import { DECK_PICTURES, type DeckKey, type DeckLab, type DeckPicture } from '#shared/lab.ts';
import type { Command, DeckStatus } from '#shared/protocol.ts';

// Each Stream Deck key in the lab: nothing, a colour, or one of the deck's pictures; and the deck's brightness.
const props = defineProps<{ deck: DeckLab; status: DeckStatus | undefined; disabled: boolean }>();
const emit = defineEmits<{ send: [command: Command] }>();
// A Mini's six keys until the deck says how many it has.
const count = () => props.status?.keys ?? 6;
const setKey = (index: number, key: DeckKey) => emit('send', { type: 'lab-deck-key', index, key });
function choose(index: number, value: string) {
  if (value === 'blank') return setKey(index, { kind: 'blank' });
  if (value === 'fill') return setKey(index, { kind: 'fill', colour: '#f2b33d' });
  setKey(index, { kind: 'picture', picture: value as DeckPicture });
}
const choice = (key: DeckKey) => (key.kind === 'picture' ? key.picture : key.kind);
</script>

<template>
  <section class="panel" aria-labelledby="lab-deck-heading">
    <h2 id="lab-deck-heading">Stream Deck keys</h2>
    <p class="hint">{{ status ? `${status.model}, ${status.keys} keys` : 'No Stream Deck plugged into the Pi.' }} Presses show on the TV and do nothing else.</p>
    <label v-for="(key, index) in deck.keys.slice(0, count())" :key="index" class="assign">
      <span>Key {{ index + 1 }}</span>
      <select :value="choice(key)" :disabled="disabled" @change="choose(index, ($event.target as HTMLSelectElement).value)">
        <option value="blank">nothing</option>
        <option value="fill">a colour</option>
        <option v-for="picture in DECK_PICTURES" :key="picture" :value="picture">{{ picture }}</option>
      </select>
      <input v-if="key.kind === 'fill'" type="color" :value="key.colour" :disabled="disabled" @change="setKey(index, { kind: 'fill', colour: ($event.target as HTMLInputElement).value })">
    </label>
    <label class="volume">Brightness <input type="range" min="0" max="100" :value="deck.brightness" :disabled="disabled" @change="emit('send', { type: 'lab-deck-brightness', percent: Number(($event.target as HTMLInputElement).value) })"></label>
    <p class="hint">Keys are drawn without fonts on the Pi, so they hold colours and pictures, not words.</p>
    <LabFeedback />
  </section>
</template>
