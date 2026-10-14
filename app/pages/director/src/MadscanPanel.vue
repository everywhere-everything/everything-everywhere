<script setup lang="ts">
import { computed, ref, watchEffect } from 'vue';
import type { Command } from '#shared/protocol.ts';
import { EGGS, type Egg, type MadscanDirection } from '#shared/madscan.ts';
import { CARD_COUNT } from '#shared/card-geometry.ts';
import { drawAnchorCards, printPage } from './paper-page.ts';

// The parent hides the eggs: each sits on a printed card around the house, and only the TV can see it. "Found it" is
// for a card the TV cannot read, on trust.
const props = defineProps<{ direction: MadscanDirection; playing: boolean; disabled: boolean; printer: boolean }>();
const emit = defineEmits<{ send: [command: Command] }>();
const EGG_NAMES: Record<Egg, string> = { golden: 'golden egg', striped: 'striped egg', spotted: 'spotted egg', starry: 'starry egg', rainbow: 'rainbow egg', silver: 'silver egg' };
const CARDS = Array.from({ length: CARD_COUNT }, (_, i) => i + 1);

const card = ref(1);
const egg = ref<Egg>('golden');
const free = computed(() => CARDS.filter(item => !props.direction.placements.some(placement => placement.card === item)));
// The chosen card is always one without an egg.
watchEffect(() => { if (!free.value.includes(card.value) && free.value.length) card.value = free.value[0]; });
function hide() {
  emit('send', { type: 'madscan-place', card: card.value, egg: egg.value });
  card.value = free.value.find(item => item !== card.value) ?? card.value;
}

// The cards that hold eggs, two to a page.
const printing = ref(false);
const printed = ref('');
async function print() {
  const cards = props.direction.placements.map(placement => placement.card);
  printing.value = true;
  printed.value = '';
  try {
    for (let i = 0; i < cards.length; i += 2) {
      const page = cards.slice(i, i + 2) as [number] | [number, number];
      printed.value = await printPage(drawAnchorCards(page), `Madscan cards ${page.join(' and ')}`);
    }
  } catch {
    printed.value = 'The Pi could not be reached.';
  }
  printing.value = false;
}
</script>

<template>
  <div class="live-game">
    <p class="hint">
      The {{ direction.searcher }} seat's phone searches; the other player sits at the TV.
      <template v-if="direction.camera !== 'allowed'"> The camera is not allowed on the TV yet: allow it on the setup page.</template>
    </p>
    <div class="levers">
      <button type="button" :disabled="disabled" @click="emit('send', { type: 'madscan-swap' })">Swap places</button>
    </div>
    <ul v-if="direction.placements.length" class="madscan-eggs">
      <li v-for="placement in direction.placements" :key="placement.card">
        <span>Card {{ placement.card }}: {{ EGG_NAMES[placement.egg] }}{{ direction.found.includes(placement.card) ? ', found' : '' }}</span>
        <button type="button" class="small" :disabled="disabled || !playing || direction.found.includes(placement.card)" @click="emit('send', { type: 'madscan-found', card: placement.card })">Found it</button>
        <button type="button" class="small" :disabled="disabled" @click="emit('send', { type: 'madscan-place', card: placement.card, egg: null })">Take away</button>
      </li>
    </ul>
    <p v-else class="hint">No eggs hidden yet.</p>
    <fieldset class="madscan-hide" :disabled="disabled || !free.length">
      <legend>Hide an egg</legend>
      <label>On card <select v-model.number="card"><option v-for="item in free" :key="item" :value="item">{{ item }}</option></select></label>
      <label>Egg <select v-model="egg"><option v-for="item in EGGS" :key="item" :value="item">{{ EGG_NAMES[item] }}</option></select></label>
      <button type="button" @click="hide">Hide it</button>
    </fieldset>
    <p class="hint">
      Hang the printed cards flat where they can be seen. The searcher grabs an egg when its card is in the middle of
      the picture and close.
      <button v-if="printer && direction.placements.length" type="button" class="small" :disabled="disabled || printing" @click="print">Print these cards</button>
      {{ printed }}
    </p>
  </div>
</template>
