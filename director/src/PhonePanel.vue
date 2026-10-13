<script setup lang="ts">
import { computed } from 'vue';
import { preferredUrl } from './qr.ts';
import QrCode from './QrCode.vue';

// Shown only when the Pi serves the phone app; the certificate step lives on the setup page.
const props = defineProps<{ phoneUrls: string[] }>();
const appUrl = computed(() => preferredUrl(props.phoneUrls));
</script>

<template>
  <section v-if="appUrl" class="panel phones" aria-labelledby="phones-heading">
    <h2 id="phones-heading">Phones</h2>
    <QrCode :text="appUrl" />
    <p class="hint">Scan with each phone in the cockpit, then pick the seat it sits next to. A phone new to the house needs the certificate from the setup page first.</p>
  </section>
</template>
