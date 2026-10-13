<script setup lang="ts">
import { computed, inject } from 'vue';
import type { Connection } from '../../shared/connection.ts';
import { MODULES } from '../../shared/plans.ts';
import { gameTitle } from '../../shared/worlds.ts';
import Dots from './Dots.vue';

// The gamekeeper's latest proposal for tonight, pinned in its chat until it is used.
const { link, session, status, send } = inject<Connection>('connection')!;
const designer = computed(() => status.value?.designer);
const proposal = computed(() => status.value?.plans.find(plan => plan.id === designer.value?.last?.planId));
const inUse = computed(() => session.value?.plan?.id === proposal.value?.id);
const setting = (value: number | string[] | undefined) => (Array.isArray(value) ? value.join(', ') : value);
</script>

<template>
  <p v-if="designer?.thinking" class="hint">Designing a game for tonight <Dots label="Designing" /></p>
  <p v-else-if="designer?.error" class="hint warn">{{ designer.error }}</p>
  <article v-if="proposal && designer?.last && !inUse" class="proposal">
    <h3>{{ proposal.title }} <small>· {{ gameTitle(session?.world, proposal.game) }}</small></h3>
    <p>{{ designer.last.why }}</p>
    <details>
      <summary>Details</summary>
      <p class="hint">{{ proposal.summary }}</p>
      <p v-if="proposal.story.premise" class="hint"><strong>Story:</strong> {{ proposal.story.premise }}</p>
      <p class="hint"><template v-for="spec in MODULES[proposal.game].parameters" :key="spec.name">{{ spec.label }}: {{ setting(proposal.parameters[spec.name]) }} · </template></p>
      <ul v-if="proposal.checklist.length" class="hint checklist"><li v-for="item in proposal.checklist" :key="item">{{ item }}</li></ul>
    </details>
    <button type="button" :disabled="link !== 'connected'" @click="send({ type: 'plan-activate', id: proposal.id })">Use this plan</button>
  </article>
</template>
