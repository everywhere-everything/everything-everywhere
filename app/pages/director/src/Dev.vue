<script setup lang="ts">
import { inject } from 'vue';
import type { Connection } from '#shared/connection.ts';
import { MANIFESTS, DEVICE_KINDS } from '#shared/capabilities.ts';
import { EXPERIMENTS, EXPERIMENT_TITLES, LAB_DEVICES } from '#shared/lab.ts';
import LabControllersPanel from './LabControllersPanel.vue';
import LabSoundPanel from './LabSoundPanel.vue';
import LabSimplePanels from './LabSimplePanels.vue';
import LabDeckPanel from './LabDeckPanel.vue';
import LabEventsPanel from './LabEventsPanel.vue';

// The lab (docs/proposals/lab.md): try devices, sound and visuals on the TV without a round.
const { link, session, status, labEvents, send } = inject<Connection>('connection')!;
// These experiments have panels of their own; the rest share one.
const OWN_PANELS = ['controllers', 'preflight-sound', 'stream-deck'];
</script>

<template>
  <div v-if="session" class="layout">
    <section class="panel" aria-labelledby="lab-heading">
      <h2 id="lab-heading">Lab</h2>
      <p>{{ session.lab ? `The TV shows the lab: ${EXPERIMENT_TITLES[session.lab.experiment]}.` : 'The TV shows the games.' }}</p>
      <fieldset class="choices" :disabled="link !== 'connected'">
        <legend>Experiment on the TV</legend>
        <label v-for="experiment in EXPERIMENTS" :key="experiment">
          <input type="radio" name="experiment" :checked="session.lab?.experiment === experiment" @change="send({ type: 'lab-open', experiment })">
          {{ EXPERIMENT_TITLES[experiment] }}
        </label>
      </fieldset>
      <div class="levers">
        <button type="button" :disabled="link !== 'connected' || !session.lab" @click="send({ type: 'lab-close' })">Close the lab</button>
      </div>
      <p class="hint">Opening the lab stops a round in play. The lab is not saved: after a restart the TV shows the games.</p>
    </section>
    <LabControllersPanel v-if="session.lab?.experiment === 'controllers'" :output="session.lab.pad" :disabled="link !== 'connected'" @send="send" />
    <LabSoundPanel v-if="session.lab?.experiment === 'preflight-sound'" :session="session" :disabled="link !== 'connected'" @send="send" />
    <LabDeckPanel v-if="session.lab?.experiment === 'stream-deck'" :deck="session.lab.deck" :status="status?.deck" :disabled="link !== 'connected'" @send="send" />
    <LabSimplePanels v-if="session.lab && !OWN_PANELS.includes(session.lab.experiment)" :lab="session.lab" :session="session" :status="status" :disabled="link !== 'connected'" @send="send" />
    <LabEventsPanel v-if="session.lab" :events="labEvents" />
    <section class="panel" aria-labelledby="lab-devices-heading">
      <h2 id="lab-devices-heading">Every device in the lab</h2>
      <dl>
        <template v-for="kind in DEVICE_KINDS" :key="kind">
          <dt>{{ MANIFESTS[kind].name }}</dt>
          <dd v-if="LAB_DEVICES[kind].state === 'built'" class="ok">{{ EXPERIMENT_TITLES[LAB_DEVICES[kind].experiment] }}</dd>
          <dd v-else class="unknown">To build: {{ LAB_DEVICES[kind].plan }}</dd>
        </template>
      </dl>
    </section>
  </div>
  <p v-else class="status">Connecting to the Pi…</p>
</template>
