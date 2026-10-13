<script setup lang="ts">
import { computed } from 'vue';
import { certificateUrl, preferredUrl } from './qr.ts';
import QrCode from './QrCode.vue';

// Each phone trusts the Pi once, by installing the home certificate; then the phone app may use the camera.
const props = defineProps<{ phoneUrls: string[] }>();
const appUrl = computed(() => preferredUrl(props.phoneUrls));
const port = location.port;
</script>

<template>
  <section class="panel phones" aria-labelledby="phone-setup-heading">
    <h2 id="phone-setup-heading">Phones</h2>
    <template v-if="appUrl">
      <QrCode :text="certificateUrl(appUrl, port)" />
      <p class="hint">
        iPhone: scan with the camera, open in Safari and allow the profile. Then Settings → Profile Downloaded → Install,
        and switch it on under Settings → General → About → Certificate Trust Settings.
        Android: open <a :href="certificateUrl(appUrl, port, 'ca.crt')">the certificate file</a> and install it as a CA certificate.
        After that, the phone app's QR code is on the director page.
      </p>
    </template>
    <p v-else class="hint">
      The phone app needs HTTPS for the camera, and the Pi has no certificate yet. On the Mac, run
      <code>scripts/tls/make-certs.sh</code> and deploy again.
    </p>
  </section>
</template>
