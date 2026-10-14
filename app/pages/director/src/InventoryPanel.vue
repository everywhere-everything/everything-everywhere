<script setup lang="ts">
import { ref, watch } from 'vue';
import { DEVICE_KINDS, MANIFESTS } from '#shared/capabilities.ts';
import { describeProfile } from '#shared/midi-profile.ts';
import type { Connected, DeviceKind, Inventory, Place } from '#shared/capabilities.ts';
import type { Command, Status } from '#shared/protocol.ts';
import type { UsbDevice } from '#shared/usb.ts';
import UsbDevices from './UsbDevices.vue';

// What the family has, what is plugged into the Pi, and where they play. Games and the coming game designer choose from this list,
// so every kit is playable; only the Pi and the TV are required.
const props = defineProps<{ inventory: (Inventory & { connected: Connected }) | undefined; status: Status | undefined; usb: UsbDevice[]; release: string | null; disabled: boolean }>();
const emit = defineEmits<{ send: [command: Command] }>();

const LISTED = DEVICE_KINDS.filter(kind => kind !== 'parent');
// Devices the platform cannot see are ticked by the parent; the rest show what is connected.
const declared = (kind: DeviceKind) => MANIFESTS[kind].detected === 'declared';
const have = ref<Record<string, boolean>>({});
const places = ref<Place[]>([]);
let loaded = false;
// Fill the form once from the Pi; afterwards the form is the parent's until they save.
watch(() => props.inventory, inventory => {
  if (!inventory || loaded) return;
  loaded = true;
  for (const kind of LISTED) {
    const item = inventory.items.find(entry => entry.kind === kind);
    have.value[kind] = (item?.count ?? 0) > 0;
  }
  places.value = inventory.places.map(place => ({ ...place }));
}, { immediate: true });

function save() {
  emit('send', {
    type: 'inventory-set',
    inventory: {
      items: LISTED.flatMap(kind => {
        const count = declared(kind) && have.value[kind] ? 1 : 0;
        return count ? [{ kind, count, note: '' }] : [];
      }),
      places: places.value.filter(place => place.name.trim()),
    },
  });
}
// The technical details of a device that is connected now, as the Pi and the TV page report them.
function details(kind: DeviceKind): string[] {
  const status = props.status;
  if (!status || !(props.inventory?.connected[kind] ?? 0)) return [];
  const controllers = status.tv?.controllers ?? [];
  const isDualSense = (line: string) => /dualsense|wireless controller/i.test(line);
  switch (kind) {
    case 'dualsense': return controllers.filter(isDualSense);
    case 'gamepad': return controllers.filter(line => !isDualSense(line));
    case 'phone': return status.devices.phones.map(seat => `${seat} seat`);
    case 'pico-panel': return [`${status.devices.panels} connected`];
    case 'stream-deck': return status.deck ? [status.deck.model] : [];
    case 'music-keyboard': return status.midi ? [status.midi.name, ...describeProfile(status.midi.profile)] : [];
    case 'wiim': return [status.music.device ?? 'Spotify device', status.music.volume === null ? '' : `volume ${status.music.volume}%`].filter(Boolean);
    case 'tv': return status.tv ? [status.tv.viewport, `${status.tv.fps} fps`, `sound ${status.tv.sound}`] : [];
    case 'pi': {
      const health = status.health;
      return [health.temperatureC === null ? '' : `${health.temperatureC.toFixed(0)} °C`, `${health.cpus} cores`, health.wifi ? `Wi-Fi ${health.wifi.signalDbm} dBm${health.wifi.band ? `, ${health.wifi.band}` : ''}` : ''].filter(Boolean);
    }
    default: return [];
  }
}
const here = (kind: DeviceKind) => (declared(kind) ? have.value[kind] : (props.inventory?.connected[kind] ?? 0) > 0);
const capabilityList = (kind: DeviceKind) => MANIFESTS[kind].offers.filter(offer => offer.capability !== 'parent').map(offer => offer.capability).join(', ');
</script>

<template>
  <section class="panel inventory" aria-labelledby="inventory-heading">
    <h2 id="inventory-heading">Inventory</h2>
    <p class="hint">What the family has and where you play. Only the Pi and the TV are required; games use whatever else is here, and you as a stand-in where something is missing.</p>
    <form @submit.prevent="save">
      <fieldset :disabled="disabled">
        <dl class="devices">
          <template v-for="kind in LISTED" :key="kind">
            <dt>{{ MANIFESTS[kind].name }}<small v-if="MANIFESTS[kind].needs" class="hint"><br>{{ MANIFESTS[kind].needs }}</small></dt>
            <dd :class="here(kind) ? 'ok' : 'unknown'">
              <label v-if="declared(kind)" class="have"><input v-model="have[kind]" type="checkbox"> We have this</label>
              <template v-else>{{ here(kind) ? `Here now: ${inventory?.connected[kind]}` : 'Not here now' }}</template>
              <small v-for="line in details(kind)" :key="line" class="hint"> · {{ line }}</small>
              <small class="hint can"><br>Can do: {{ capabilityList(kind) }}</small>
            </dd>
          </template>
        </dl>
        <UsbDevices :usb="usb" :release="release" />
        <h3>Places</h3>
        <p class="hint">Rooms and corners the games may use, such as "behind the sofa: the engine room".</p>
        <div v-for="(place, index) in places" :key="index" class="place">
          <input v-model="place.name" maxlength="40" placeholder="Name" aria-label="Place name">
          <input v-model="place.note" maxlength="120" placeholder="What it is good for" aria-label="Place note">
          <button type="button" class="small" @click="places.splice(index, 1)">Remove</button>
        </div>
        <div class="levers">
          <button type="button" class="small" @click="places.push({ name: '', note: '' })">Add a place</button>
          <button type="submit">Save</button>
        </div>
      </fieldset>
    </form>
  </section>
</template>
