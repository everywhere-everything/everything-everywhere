<script setup lang="ts">
import type { Command, Welcome } from '../../shared/protocol.ts';

// A new Machine Room's first steps. Until they are marked done, the TV shows the welcome screen with this page's address.
defineProps<{ welcome: Welcome; disabled: boolean }>();
const emit = defineEmits<{ send: [command: Command] }>();
</script>

<template>
  <section v-if="welcome === 'showing'" class="panel getting-started" aria-labelledby="getting-started-heading">
    <h2 id="getting-started-heading">Getting started</h2>
    <p>Only the Pi and the TV are needed. Everything below is optional and can be changed later.</p>
    <ol>
      <li><a href="#voice-heading">Choose the language</a> the TV, phones and narrator speak.</li>
      <li><a href="/director/worlds">Choose a world</a> from the shelf, or make your own.</li>
      <li><a href="#family-art-heading">Add the children's drawings and voices</a>, if you like. They stay on the Pi.</li>
      <li><a href="#inventory-heading">Plug in what you have</a>: controllers, a Stream Deck, a music keyboard. Anything the Pi does not know yet shows as an unknown device, which you can share so it can be added to Machine Room.</li>
      <li><a href="#phone-setup-heading">Set up the phones</a>, if the children will use them.</li>
    </ol>
    <div class="levers">
      <button type="submit" :disabled="disabled" @click="emit('send', { type: 'welcome', welcome: 'done' })">Done: show the games on the TV</button>
    </div>
  </section>
  <p v-else class="hint again">
    <button type="button" class="small" :disabled="disabled" @click="emit('send', { type: 'welcome', welcome: 'showing' })">Show the welcome screen on the TV</button>
    with this page's address, for setting up from another device.
  </p>
</template>
