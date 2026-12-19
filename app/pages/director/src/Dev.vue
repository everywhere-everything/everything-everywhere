<script setup lang="ts">
import { computed, inject, watch } from 'vue';
import type { Connection } from '#shared/connection.ts';
import { MANIFESTS } from '#devices/capabilities.ts';
import { EXPERIMENT_NEEDS, EXPERIMENT_TITLES, EXPERIMENTS, offeredExperiments, setUpKinds, type Experiment } from '#shared/lab.ts';
import LabControllersPanel from '#devices/controllers/director/LabControllersPanel.vue';
import LabSoundPanel from './LabSoundPanel.vue';
import LabSimplePanels from './LabSimplePanels.vue';
import LabDeckPanel from '#devices/stream-deck/director/LabDeckPanel.vue';
import ActivityPanel from './ActivityPanel.vue';

// The lab (docs/proposals/lab.md): try devices, sound and visuals on the TV without a round.
const { link, session, status, activity, send } = inject<Connection>('connection')!;
const navigate = inject<(page: 'flow') => void>('navigate')!;
// Ask for the log on every (re)connection; what happens in the lab then arrives with everything else.
watch(link, state => { if (state === 'connected') send({ type: 'activity-request' }); }, { immediate: true });
// These experiments have panels of their own; the rest share one.
const OWN_PANELS = ['controllers', 'preflight-sound', 'stream-deck'];

// Only devices the family has set up: listed in the inventory, connected now, or chosen on the setup page.
const setUp = computed(() => {
  const kinds = setUpKinds(status.value?.inventory ?? { items: [] }, status.value?.inventory.connected ?? {});
  if (status.value?.paper.printer) kinds.add('printer');
  if (status.value?.paper.scanner) kinds.add('scanner');
  if (status.value && status.value.music.spotify !== 'not-set-up') kinds.add('wiim');
  return kinds;
});
// Experiments whose devices are not set up are shown but cannot be chosen; the open one stays choosable even if its device has gone.
const offered = computed(() => offeredExperiments(setUp.value));
const choosable = (experiment: Experiment) => offered.value.includes(experiment) || session.value?.lab?.experiment === experiment;
function needs(experiment: Experiment): string {
  const kinds = EXPERIMENT_NEEDS[experiment];
  return kinds === 'always' ? '' : `Needs ${kinds.map(kind => MANIFESTS[kind].name).join(' or ')}`;
}
</script>

<template>
  <div v-if="session">
    <div class="control-bar">
      <button type="button" role="switch" class="lab-switch" :class="{ on: session.lab }" :aria-checked="session.lab !== null" :disabled="link !== 'connected'"
        @click="send(session.lab ? { type: 'lab-close' } : { type: 'lab-open', experiment: 'screen' })">
        {{ session.lab ? 'Dev lab on' : 'Dev lab off' }}
      </button>
      <p class="lab-state">{{ session.lab ? `The TV shows the lab: ${EXPERIMENT_TITLES[session.lab.experiment]}. Press to send it back to the games.` : 'The TV shows the games. Press to open the lab on the TV.' }}</p>
    </div>
    <div class="layout">
      <section class="panel" aria-labelledby="lab-heading">
        <h2 id="lab-heading">Lab</h2>
        <fieldset class="choices stacked" :disabled="link !== 'connected'">
          <legend>Experiment on the TV</legend>
          <label v-for="experiment in EXPERIMENTS" :key="experiment">
            <input type="radio" name="experiment" :checked="session.lab?.experiment === experiment" :disabled="!choosable(experiment)" @change="send({ type: 'lab-open', experiment })">
            <span>{{ EXPERIMENT_TITLES[experiment] }}<small v-if="!choosable(experiment)" class="hint">{{ needs(experiment) }}</small></span>
          </label>
        </fieldset>
        <p class="hint">Opening the lab stops a round in play, and starting a round closes it. The lab is not saved: after a restart the TV shows the games.</p>
      </section>
      <section class="panel" aria-labelledby="flow-heading">
        <h2 id="flow-heading">Game flow</h2>
        <p>Work on how a game plays without the TV or the children: start from any moment, pause, step, rewind, and try any kit of devices.</p>
        <a class="button small" href="/director/flow" @click.prevent="navigate('flow')">Open the cockpit flow bench</a>
      </section>
      <LabControllersPanel v-if="session.lab?.experiment === 'controllers'" :output="session.lab.pad" :disabled="link !== 'connected'" @send="send" />
      <LabSoundPanel v-if="session.lab?.experiment === 'preflight-sound'" :session="session" :disabled="link !== 'connected'" @send="send" />
      <LabDeckPanel v-if="session.lab?.experiment === 'stream-deck'" :deck="session.lab.deck" :status="status?.deck" :disabled="link !== 'connected'" @send="send" />
      <LabSimplePanels v-if="session.lab && !OWN_PANELS.includes(session.lab.experiment)" :lab="session.lab" :session="session" :status="status" :disabled="link !== 'connected'" @send="send" />
      <ActivityPanel :entries="activity" />
    </div>
  </div>
  <p v-else class="status">Connecting to the Pi…</p>
</template>
