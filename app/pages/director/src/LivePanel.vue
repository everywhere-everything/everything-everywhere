<script setup lang="ts">
import { computed, inject } from 'vue';
import type { Connection } from '#shared/connection.ts';
import { gameTitle } from '#shared/worlds.ts';
import CockpitPanel from './CockpitPanel.vue';
import FireflyPanel from './FireflyPanel.vue';
import JambackPanel from './JambackPanel.vue';
import MadscanPanel from './MadscanPanel.vue';
import PlatformerPanel from './PlatformerPanel.vue';

// What is happening on the TV right now, and the levers for the game being played. The story is in the Gamekeeper panel.
const { link, session, status, send } = inject<Connection>('connection')!;
const disabled = computed(() => link.value !== 'connected');
const playing = computed(() => session.value?.phase === 'playing');
const look = computed(() => session.value?.look);
const usual = computed(() => !look.value || (look.value.timeOfDay === 'usual' && look.value.weather === 'clear' && look.value.light === 'neutral' && !look.value.title));
</script>

<template>
  <section v-if="session" class="panel live" aria-labelledby="live-heading">
    <h2 id="live-heading">Live: {{ gameTitle(session.world, session.game) }}</h2>
    <p class="hint">{{ playing ? 'Playing now.' : session.phase === 'preflight' ? 'Preflight: every device is waking up together. Play starts by itself.' : 'Waiting to start. Press Start under Tonight.' }}</p>
    <CockpitPanel
      v-if="session.game === 'cockpit'"
      :direction="session.cockpit" :names="session.names" :inventory="status?.inventory"
      :faults="session.plan?.game === 'cockpit' ? session.plan.parameters.faults : undefined"
      :playing="playing" :disabled="disabled" @send="send"
    />
    <PlatformerPanel v-else-if="session.game === 'platformer'" :level="session.platformerLevel" :disabled="disabled" @send="send" />
    <FireflyPanel v-else-if="session.game === 'firefly'" :direction="session.firefly" :playing="playing" :disabled="disabled" @send="send" />
    <JambackPanel v-else-if="session.game === 'jamback'" :direction="session.jamback" :playing="playing" :disabled="disabled" @send="send" />
    <MadscanPanel v-else-if="session.game === 'madscan'" :direction="session.madscan" :playing="playing" :disabled="disabled" :printer="Boolean(status?.paper.printer)" @send="send" />

    <p class="art">
      <strong>On the TV:</strong>
      {{ usual || !look ? 'the usual look' : [look.timeOfDay, look.weather, look.light].join(' · ') + (look.title ? ` · “${look.title}”` : '') }}
      <button v-if="!usual" type="button" class="small" :disabled="disabled" @click="send({ type: 'art-reset' })">Usual look</button>
    </p>
  </section>
</template>
