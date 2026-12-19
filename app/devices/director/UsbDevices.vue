<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import { MANIFESTS, type Capability } from '#devices/capabilities.ts';
import { SHAREABLE_CAPABILITIES, agentPrompt, deviceReport } from '#devices/device-report.ts';
import type { UsbDevice } from '#devices/usb.ts';

// What is plugged into the Pi, inside the inventory. A device Machine Room does not know yet can be described and shared,
// so it can be added for everyone; nothing leaves the Pi unless the parent copies it.
const props = defineProps<{ usb: UsbDevice[]; release: string | null }>();

const key = (device: UsbDevice, i: number) => `${device.vendorId}:${device.productId}:${i}`;
const label = (device: UsbDevice) => [device.manufacturer, device.product].filter(Boolean).join(' ') || `USB device ${device.vendorId}:${device.productId}`;
const playable = computed(() => props.usb.filter(device => device.known !== 'not-for-play'));
const sharing = ref<string | null>(null);
const notes = reactive({ what: '', can: [] as Capability[], notes: '' });
const copied = ref('');

function open(id: string) {
  sharing.value = sharing.value === id ? null : id;
  Object.assign(notes, { what: '', can: [], notes: '' });
  copied.value = '';
}
function report(device: UsbDevice) {
  return deviceReport(device, notes, props.release);
}
async function copy(text: string, what: string) {
  try { await navigator.clipboard.writeText(text); copied.value = `${what} copied.`; } catch { copied.value = 'Select the text and copy it by hand.'; }
}
</script>

<template>
  <div class="usb">
    <h3>Plugged into the Pi</h3>
    <p v-if="!playable.length" class="hint">Nothing on the Pi's USB ports yet, or this is not a Pi. Plug something in and it shows here within a few seconds.</p>
    <dl v-else class="devices">
      <template v-for="(device, i) in playable" :key="key(device, i)">
        <dt>{{ label(device) }}<small class="hint"><br>{{ device.vendorId }}:{{ device.productId }} · {{ device.interfaces.join(', ') || 'no interfaces listed' }}</small></dt>
        <dd v-if="device.known && device.known !== 'not-for-play'" class="ok">{{ MANIFESTS[device.known].name }}</dd>
        <dd v-else class="warn">
          Unknown
          <button type="button" class="small" :aria-expanded="sharing === key(device, i)" @click="open(key(device, i))">Share this device</button>
        </dd>
        <div v-if="sharing === key(device, i)" class="share">
          <p class="hint">Machine Room does not know this device yet. Describe it and copy the report into an issue, or give it to your coding agent. Nothing is sent from the Pi. Please do not write anyone's name.</p>
          <label>What is it? <input v-model="notes.what" type="text" placeholder="An arcade button box, a drum pad, a light strip…" /></label>
          <fieldset class="choices">
            <legend>What could it do in a game?</legend>
            <label v-for="capability in SHAREABLE_CAPABILITIES" :key="capability"><input v-model="notes.can" type="checkbox" :value="capability" /> {{ capability }}</label>
          </fieldset>
          <label>Anything else? <textarea v-model="notes.notes" rows="2" placeholder="Buttons, lights, how it is powered…"></textarea></label>
          <p class="hint">This is everything that will be shared:</p>
          <pre class="report">{{ report(device) }}</pre>
          <div class="levers">
            <button type="button" @click="copy(report(device), 'Report')">Copy the report</button>
            <button type="button" @click="copy(agentPrompt(report(device)), 'Prompt')">Copy for a coding agent</button>
          </div>
          <p v-if="copied" class="hint" role="status">{{ copied }} See CONTRIBUTING.md in the repository for where to send it.</p>
        </div>
      </template>
    </dl>
  </div>
</template>
