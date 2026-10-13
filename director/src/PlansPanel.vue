<script setup lang="ts">
import { inject, ref } from 'vue';
import type { Connection } from '../../shared/connection.ts';
import { gameTitle } from '../../shared/worlds.ts';
import type { ActivePlan, Command } from '../../shared/protocol.ts';
import { MODULES, type GamePlan, type ParameterSpec } from '../../shared/plans.ts';

// Game plans: a whole session as data. Use one, or copy one and change its settings; the game designer
// will add its own here later. Built-in plans can be copied but not changed.
const props = defineProps<{ plans: GamePlan[]; active: ActivePlan | null; disabled: boolean }>();
const emit = defineEmits<{ send: [command: Command] }>();
// Games go by their names in the family's world.
const { session } = inject<Connection>('connection')!;
const title = (game: GamePlan['game']) => gameTitle(session.value?.world, game);
const editing = ref<GamePlan>();
const checklistText = ref('');

const BY = { 'built-in': 'built in', parent: 'yours', designer: 'from the game designer' };
function describe(spec: ParameterSpec, value: number | string[] | undefined) {
  return `${spec.label}: ${Array.isArray(value) ? value.join(', ') : value}`;
}
function copy(plan: GamePlan) {
  const slug = plan.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || plan.game;
  editing.value = structuredClone({ ...plan, id: `${slug}-${Date.now().toString(36)}`, title: `${plan.title} (ours)`, by: 'parent' as const });
  checklistText.value = plan.checklist.join('\n');
}
function edit(plan: GamePlan) {
  editing.value = structuredClone(plan);
  checklistText.value = plan.checklist.join('\n');
}
function toggle(list: string[], option: string) {
  const at = list.indexOf(option);
  if (at >= 0) list.splice(at, 1); else list.push(option);
}
function save() {
  if (!editing.value) return;
  emit('send', { type: 'plan-save', plan: { ...editing.value, checklist: checklistText.value.split('\n').map(line => line.trim()).filter(Boolean) } });
  editing.value = undefined;
}
</script>

<template>
  <section class="panel plans" aria-labelledby="plans-heading">
    <h2 id="plans-heading">Game plans</h2>
    <p class="hint">A plan is a game with its settings, the storyteller's levers and a setup checklist. Using one switches the TV to its game.</p>
    <ul class="plan-list">
      <li v-for="plan in plans" :key="plan.id" :class="{ active: active?.id === plan.id }">
        <h3>{{ plan.title }} <small>· {{ title(plan.game) }} · {{ BY[plan.by] }}</small></h3>
        <p class="hint">{{ plan.summary }}</p>
        <p class="hint">
          <template v-for="spec in MODULES[plan.game].parameters" :key="spec.name">{{ describe(spec, plan.parameters[spec.name]) }} · </template>
          Storyteller levers: {{ plan.levers.join(', ') || 'none' }}
        </p>
        <ul v-if="plan.checklist.length" class="hint checklist"><li v-for="item in plan.checklist" :key="item">{{ item }}</li></ul>
        <div class="levers">
          <button type="button" class="small" :disabled="disabled || active?.id === plan.id" @click="emit('send', { type: 'plan-activate', id: plan.id })">{{ active?.id === plan.id ? 'In use' : 'Use' }}</button>
          <button type="button" class="small" :disabled="disabled" @click="copy(plan)">Copy and change</button>
          <template v-if="plan.by !== 'built-in'">
            <button type="button" class="small" :disabled="disabled" @click="edit(plan)">Change</button>
            <button type="button" class="small" :disabled="disabled" @click="emit('send', { type: 'plan-delete', id: plan.id })">Delete</button>
          </template>
        </div>
      </li>
    </ul>

    <form v-if="editing" class="plan-editor" @submit.prevent="save">
      <fieldset :disabled="disabled">
        <legend>{{ editing.title }} ({{ title(editing.game) }})</legend>
        <label><span>Title</span><input v-model="editing.title" maxlength="80" required></label>
        <label class="stacked"><span>Summary</span><textarea v-model="editing.summary" rows="2" maxlength="300" /></label>
        <template v-for="spec in MODULES[editing.game].parameters" :key="spec.name">
          <label v-if="spec.kind === 'number'"><span>{{ spec.label }}</span><input v-model.number="editing.parameters[spec.name]" type="number" :min="spec.min" :max="spec.max"></label>
          <div v-else class="choices"><span>{{ spec.label }}:</span>
            <label v-for="option in spec.options" :key="option"><input type="checkbox" :checked="(editing.parameters[spec.name] as string[]).includes(option)" @change="toggle(editing.parameters[spec.name] as string[], option)"> {{ option }}</label>
          </div>
        </template>
        <div v-if="MODULES[editing.game].levers.length" class="choices"><span>Storyteller levers:</span>
          <label v-for="lever in MODULES[editing.game].levers" :key="lever"><input type="checkbox" :checked="editing.levers.includes(lever)" @change="toggle(editing.levers, lever)"> {{ lever }}</label>
        </div>
        <label class="stacked"><span>Story premise (for the storyteller)</span><textarea v-model="editing.story.premise" rows="2" maxlength="400" /></label>
        <label class="stacked"><span>Art brief (for the art director)</span><textarea v-model="editing.story.artBrief" rows="2" maxlength="400" /></label>
        <label class="stacked"><span>Setup checklist, one per line</span><textarea v-model="checklistText" rows="3" /></label>
        <div class="levers"><button type="submit">Save plan</button><button type="button" @click="editing = undefined">Cancel</button></div>
      </fieldset>
    </form>
  </section>
</template>
