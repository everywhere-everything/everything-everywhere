<script setup lang="ts">
import { computed, ref } from 'vue';
import { certificateUrl, preferredUrl, qrPath } from './qr.ts';

const port = location.port;

// QR codes for the kids' phones: the home certificate first (once per phone), then the phone app.
const props = defineProps<{ phoneUrls: string[] }>();
const step = ref<'app' | 'certificate'>('app');

const appUrl = computed(() => preferredUrl(props.phoneUrls));
const shown = computed(() => {
  if (!appUrl.value) return undefined;
  return step.value === 'app' ? appUrl.value : certificateUrl(appUrl.value, location.port);
});
const code = computed(() => (shown.value ? qrPath(shown.value) : undefined));
</script>

<template>
  <section class="panel phones" aria-labelledby="phones-heading">
    <h2 id="phones-heading">Phones</h2>
    <template v-if="code && shown">
      <div class="steps" role="tablist">
        <button type="button" role="tab" :aria-selected="step === 'certificate'" @click="step = 'certificate'">1. Certificate (once)</button>
        <button type="button" role="tab" :aria-selected="step === 'app'" @click="step = 'app'">2. Phone app</button>
      </div>
      <svg class="qr" :viewBox="`-4 -4 ${code.size + 8} ${code.size + 8}`" role="img" :aria-label="`QR code for ${shown}`" shape-rendering="crispEdges">
        <rect x="-4" y="-4" :width="code.size + 8" :height="code.size + 8" fill="#fff" />
        <path :d="code.path" fill="#000" />
      </svg>
      <p class="url"><a :href="shown">{{ shown }}</a></p>
      <p v-if="step === 'certificate'" class="hint">
        iPhone: scan with the camera, open in Safari and allow the profile. Then Settings → Profile Downloaded → Install,
        and switch it on under Settings → General → About → Certificate Trust Settings.
        Android: open <a :href="certificateUrl(appUrl!, port, 'ca.crt')">the certificate file</a> instead and install it as a CA certificate.
      </p>
      <p v-else class="hint">Scan with each phone in the cockpit, then pick the seat it sits next to.</p>
    </template>
    <p v-else class="hint">
      The phone app needs HTTPS for the camera, and the Pi has no certificate yet. On the Mac, run
      <code>scripts/tls/make-certs.sh</code> and deploy again.
    </p>
  </section>
</template>
