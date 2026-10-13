<script setup lang="ts">
import type { Connection } from '../../shared/connection.ts';
import { gameTitle } from '../../shared/worlds.ts';
import { computed, inject, ref } from 'vue';
import type { ActivePlan, Command, Status } from '../../shared/protocol.ts';
import { MODULES } from '../../shared/plans.ts';

// Ask the game designer for tonight's game; it proposes a plan from what the family has, and you decide.
const props = defineProps<{ designer: Status['designer']; plans: Status['plans']; active: ActivePlan | null; disabled: boolean }>();
// Games go by their names in the family's world.
const { session } = inject<Connection>('connection')!;
const title = (game: Parameters<typeof gameTitle>[1]) => gameTitle(session.value?.world, game);
const emit = defineEmits<{ send: [command: Command] }>();
const brief = ref('');
const proposal = computed(() => props.plans.find(plan => plan.id === props.designer.last?.planId));
const ask = () => emit('send', { type: 'design-request', brief: brief.value.trim() });
</script>

<template>
  <section class="panel designer" aria-labelledby="designer-heading">
    <h2 id="designer-heading">Game designer</h2>
    <form class="steer" @submit.prevent="ask">
      <input v-model="brief" maxlength="600" placeholder="Tonight: 30 minutes, three kids, something calm…" :disabled="disabled || designer.thinking">
      <button type="submit" :disabled="disabled || designer.thinking">{{ designer.thinking ? 'Designing…' : 'Design a game' }}</button>
    </form>
    <p class="hint">It looks at the inventory, your places, the children's ages and the story so far, and proposes a plan from the games we have. Nothing changes until you use it.</p>
    <p v-if="designer.error" class="hint warn">{{ designer.error }}</p>
    <article v-if="proposal && designer.last" class="proposal">
      <h3>{{ proposal.title }} <small>· {{ title(proposal.game) }}</small></h3>
      <p>{{ designer.last.why }}</p>
      <p class="hint">{{ proposal.summary }}</p>
      <p v-if="proposal.story.premise" class="hint"><strong>Story:</strong> {{ proposal.story.premise }}</p>
      <p class="hint">
        <template v-for="spec in MODULES[proposal.game].parameters" :key="spec.name">{{ spec.label }}: {{ Array.isArray(proposal.parameters[spec.name]) ? (proposal.parameters[spec.name] as string[]).join(', ') : proposal.parameters[spec.name] }} · </template>
        Levers: {{ proposal.levers.join(', ') || 'none' }}
      </p>
      <ul v-if="proposal.checklist.length" class="hint checklist"><li v-for="item in proposal.checklist" :key="item">{{ item }}</li></ul>
      <div class="levers">
        <button type="button" :disabled="disabled || active?.id === proposal.id" @click="emit('send', { type: 'plan-activate', id: proposal.id })">
          {{ active?.id === proposal.id ? 'In use' : 'Use this plan' }}
        </button>
      </div>
    </article>
  </section>
</template>
