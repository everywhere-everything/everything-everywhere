<script setup lang="ts">
import { onBeforeUnmount, shallowRef } from 'vue';
import type { Command } from '#shared/protocol.ts';
import { provideTranslate } from '#shared/i18n-vue.ts';
import { setLanguage } from '#shared/i18n.ts';
import PilotScreen from '#games/cockpit/phone/PilotScreen.vue';
import RepairScreen from '#games/cockpit/phone/RepairScreen.vue';
import type { FrameRole, FromFrame, ToFrame } from './frame.ts';

// One of the phones on the flow bench: the real phone screen, fed by the bench instead of the Pi.
const role: FrameRole = new URLSearchParams(location.search).get('role') === 'pilot' ? 'pilot' : 'repair';
const state = shallowRef<ToFrame>();
provideTranslate(() => state.value?.language);

function onMessage(event: MessageEvent) {
  if (event.origin !== location.origin || event.source !== parent) return;
  const next = event.data as ToFrame;
  setLanguage(next.language);
  state.value = next;
}
window.addEventListener('message', onMessage);
onBeforeUnmount(() => window.removeEventListener('message', onMessage));
const send = (command: Command) => parent.postMessage({ role, command } satisfies FromFrame, location.origin);
</script>

<template>
  <main v-if="state" :class="role">
    <PilotScreen v-if="role === 'pilot'" :view="state.view" :words="state.words" :playing="state.playing" @send="send" />
    <RepairScreen v-else :view="state.view" :words="state.words" :playing="state.playing" :feeling="state.feeling ?? undefined" :phone-urls="[]" :kit="state.kit" camera="pretend" @send="send" />
  </main>
</template>
