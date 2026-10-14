<script setup lang="ts">
import { computed, ref } from 'vue';
import type { Command } from '#shared/protocol.ts';
import type { PaperDevice, PaperKind, PaperStatus } from '#shared/paper.ts';
import type { World } from '#shared/worlds.ts';
import { drawTestPage, printPage } from './paper-page.ts';

// The family's printer and scanner on the home network: find or type them, print a test page, scan a page.
const props = defineProps<{ paper: PaperStatus | undefined; world: World | undefined; disabled: boolean }>();
const emit = defineEmits<{ send: [command: Command] }>();
const typed = ref<Record<PaperKind, string>>({ printer: '', scanner: '' });
const printing = ref(false);
const printed = ref('');
const scanVersion = ref(0);

const STATE_WORDS = { ready: 'ready', busy: 'busy', 'needs-attention': 'needs attention', unreachable: 'not answering' } as const;
const describe = (device: PaperDevice) => [STATE_WORDS[device.state], ...device.notes].join(', ');
const foundOf = (kind: PaperKind) => computed(() => props.paper?.found.filter(item => item.kind === kind) ?? []);
const found = { printer: foundOf('printer'), scanner: foundOf('scanner') };

function choose(kind: PaperKind, url: string | null, name = '') {
  emit('send', { type: 'paper-choose', kind, url, name });
  typed.value[kind] = '';
}
async function testPage() {
  if (!props.world) return;
  printing.value = true;
  printed.value = '';
  try { printed.value = await printPage(drawTestPage(props.world), 'Machine Room test page'); } catch { printed.value = 'The Pi could not be reached.'; }
  printing.value = false;
}
function scan() {
  scanVersion.value++;
  emit('send', { type: 'paper-scan' });
}
</script>

<template>
  <section class="panel paper" aria-labelledby="paper-heading">
    <h2 id="paper-heading">Printer and scanner</h2>
    <p class="hint">The Pi prints cards, sheets to draw on and clues, and scans the children's drawings into the games. It reaches printers and scanners on the home Wi-Fi that speak IPP Everywhere and eSCL (AirScan), which most do. Scans stay on the Pi.</p>
    <div class="levers">
      <button type="button" :disabled="disabled || paper?.finding === 'finding'" @click="emit('send', { type: 'paper-find' })">
        {{ paper?.finding === 'finding' ? 'Looking…' : 'Look on the network' }}
      </button>
    </div>
    <p v-if="paper?.finding === 'no-helper'" class="hint">Looking needs the Pi helper (installed by the deploy's set-up). Type the address instead: it is on the printer's own screen or its network report.</p>

    <div v-for="kind in (['printer', 'scanner'] as const)" :key="kind" class="paper-device">
      <h3>{{ kind === 'printer' ? 'Printer' : 'Scanner' }}</h3>
      <template v-if="paper?.[kind]">
        <p><strong>{{ paper[kind]!.name }}</strong> · {{ describe(paper[kind]!) }}</p>
        <p class="hint">{{ paper[kind]!.url }}</p>
        <div class="levers">
          <button v-if="kind === 'printer'" type="button" :disabled="disabled || printing" @click="testPage">{{ printing ? 'Printing…' : 'Print a test page' }}</button>
          <button v-else type="button" :disabled="disabled || paper.scan === 'scanning'" @click="scan">{{ paper.scan === 'scanning' ? 'Scanning…' : 'Scan a page' }}</button>
          <button type="button" :disabled="disabled" @click="emit('send', { type: 'paper-check' })">Ask how it is</button>
          <button type="button" :disabled="disabled" @click="choose(kind, null)">Forget</button>
        </div>
        <p v-if="kind === 'printer' && printed" class="hint" role="status">{{ printed }}</p>
      </template>
      <p v-else class="empty">None chosen.</p>
      <ul v-if="found[kind].value.length" class="found">
        <li v-for="item in found[kind].value" :key="item.url">
          {{ item.name }} <span class="hint">{{ item.url }}</span>
          <button type="button" class="small" :disabled="disabled || paper?.[kind]?.url === item.url" @click="choose(kind, item.url, item.name)">Use</button>
        </li>
      </ul>
      <form class="inline" @submit.prevent="choose(kind, typed[kind], '')">
        <label>Or type its address <input v-model="typed[kind]" :placeholder="kind === 'printer' ? '192.168.1.20' : 'scanner.local'" :disabled="disabled" /></label>
        <button type="submit" class="small" :disabled="disabled || !typed[kind].trim()">Use</button>
      </form>
    </div>

    <div v-if="paper?.scan === 'ready'" class="scan-result">
      <h3>The scan</h3>
      <img :src="`/paper/scan.jpg?v=${scanVersion}`" alt="The scanned page" />
      <p class="hint">Nothing is kept until you say so. Kept scans go to the family's art on the Pi.</p>
      <div class="levers">
        <button type="button" :disabled="disabled" @click="emit('send', { type: 'paper-scan-keep' })">Keep</button>
        <button type="button" :disabled="disabled" @click="emit('send', { type: 'paper-scan-discard' })">Discard</button>
      </div>
    </div>
    <p v-if="paper?.error" class="hint warn" role="alert">{{ paper.error }}</p>
  </section>
</template>
