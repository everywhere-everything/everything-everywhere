<script setup lang="ts">
import { computed, ref } from 'vue';
import type { Command } from '#shared/protocol.ts';
import type { PaperDevice, PaperKind, PaperStatus } from '#shared/paper.ts';
import type { World } from '#shared/worlds.ts';
import { drawTestPage, printPage } from './paper-page.ts';

// The family's printer, or their scanner, on the home network: find or type it, then print a test page or scan a
// page. Each is its own device with its own panel; one search of the network finds both.
const props = defineProps<{ kind: PaperKind; paper: PaperStatus | undefined; world: World | undefined; title: string; disabled: boolean }>();
const emit = defineEmits<{ send: [command: Command] }>();
const typed = ref('');
const printing = ref(false);
const printed = ref('');
const scanVersion = ref(0);

const NAME = { printer: 'Printer', scanner: 'Scanner' } as const;
const ABOUT = {
  printer: 'The Pi prints cards, sheets to draw on and clues. It reaches printers on the home Wi-Fi that speak IPP Everywhere, which most made since about 2015 do.',
  scanner: 'The Pi scans the children\'s drawings into the games. It reaches scanners on the home Wi-Fi that speak eSCL (AirScan), which most network scanners do. Scans stay on the Pi.',
} as const;
const STATE_WORDS = { ready: 'ready', busy: 'busy', 'needs-attention': 'needs attention', unreachable: 'not answering' } as const;
const describe = (device: PaperDevice) => [STATE_WORDS[device.state], ...device.notes].join(', ');
const device = computed(() => props.paper?.[props.kind] ?? null);
const found = computed(() => props.paper?.found.filter(item => item.kind === props.kind) ?? []);
// A failed job belongs to the scanner while a scan failed, and otherwise to the printer.
const error = computed(() => (props.paper?.error && (props.paper.scan === 'failed') === (props.kind === 'scanner') ? props.paper.error : null));

function choose(url: string | null, name = '') {
  emit('send', { type: 'paper-choose', kind: props.kind, url, name });
  typed.value = '';
}
async function testPage() {
  if (!props.world) return;
  printing.value = true;
  printed.value = '';
  try { printed.value = await printPage(drawTestPage(props.world, props.title), `${props.title} test page`); } catch { printed.value = 'The Pi could not be reached.'; }
  printing.value = false;
}
function scan() {
  scanVersion.value++;
  emit('send', { type: 'paper-scan' });
}
</script>

<template>
  <section class="panel paper" :aria-labelledby="`${kind}-heading`">
    <h2 :id="`${kind}-heading`">{{ NAME[kind] }}</h2>
    <p class="hint">{{ ABOUT[kind] }}</p>

    <template v-if="device">
      <p><strong>{{ device.name }}</strong> · {{ describe(device) }}</p>
      <p class="hint">{{ device.url }}</p>
      <div class="levers">
        <button v-if="kind === 'printer'" type="button" :disabled="disabled || printing" @click="testPage">{{ printing ? 'Printing…' : 'Print a test page' }}</button>
        <button v-else type="button" :disabled="disabled || paper?.scan === 'scanning'" @click="scan">{{ paper?.scan === 'scanning' ? 'Scanning…' : 'Scan a page' }}</button>
        <button type="button" :disabled="disabled" @click="emit('send', { type: 'paper-check' })">Ask how it is</button>
        <button type="button" :disabled="disabled" @click="choose(null)">Forget</button>
      </div>
      <p v-if="kind === 'printer' && printed" class="hint" role="status">{{ printed }}</p>
    </template>
    <p v-else class="empty">None chosen.</p>

    <div class="levers">
      <button type="button" :disabled="disabled || paper?.finding === 'finding'" @click="emit('send', { type: 'paper-find' })">
        {{ paper?.finding === 'finding' ? 'Looking…' : `Look for ${kind === 'printer' ? 'printers' : 'scanners'} on the network` }}
      </button>
    </div>
    <p v-if="paper?.finding === 'no-helper'" class="hint warn" role="status">Looking needs the Pi helper (installed by the deploy's set-up). Type the address instead: it is on the {{ kind }}'s own screen or its network report.</p>
    <p v-else-if="paper?.finding === 'failed'" class="hint warn" role="status">{{ paper.findProblem }} Or type the address: it is on the {{ kind }}'s own screen or its network report.</p>
    <p v-else-if="(paper?.finding === 'found' || paper?.finding === 'none-found') && !found.length" class="hint" role="status">No {{ kind }} answered on the home network. Check it is switched on and on the same Wi-Fi, or type its address.</p>
    <p v-else-if="paper?.finding === 'found'" class="hint" role="status">Found {{ found.length }}: choose one below.</p>
    <ul v-if="found.length" class="found">
      <li v-for="item in found" :key="item.url">
        {{ item.name }} <span class="hint">{{ item.url }}</span>
        <button type="button" class="small" :disabled="disabled || device?.url === item.url" @click="choose(item.url, item.name)">Use</button>
      </li>
    </ul>
    <form class="inline" @submit.prevent="choose(typed, '')">
      <label>Or type its address <input v-model="typed" :placeholder="kind === 'printer' ? '192.168.1.20' : 'scanner.local'" :disabled="disabled" /></label>
      <button type="submit" class="small" :disabled="disabled || !typed.trim()">Use</button>
    </form>

    <div v-if="kind === 'scanner' && paper?.scan === 'ready'" class="scan-result">
      <h3>The scan</h3>
      <img :src="`/paper/scan.jpg?v=${scanVersion}`" alt="The scanned page" />
      <p class="hint">Nothing is kept until you say so. Kept scans go to the family's art on the Pi.</p>
      <div class="levers">
        <button type="button" :disabled="disabled" @click="emit('send', { type: 'paper-scan-keep' })">Keep</button>
        <button type="button" :disabled="disabled" @click="emit('send', { type: 'paper-scan-discard' })">Discard</button>
      </div>
    </div>
    <p v-if="error" class="hint warn" role="alert">{{ error }}</p>
  </section>
</template>
