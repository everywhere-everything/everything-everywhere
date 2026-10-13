<script setup lang="ts">
import { computed } from 'vue';
import { PART_COLOURS } from '../../shared/protocol.ts';
import type { CockpitDirection, Command } from '../../shared/protocol.ts';
import { bindCockpit, cockpitRoles } from '../../shared/binding.ts';
import { MANIFESTS } from '../../shared/capabilities.ts';
import type { Capability, Connected, Inventory } from '../../shared/capabilities.ts';

// The parent's levers in the cockpit, the kit it found for each player, and a stand-in for whatever is missing.
const props = defineProps<{
  direction: CockpitDirection; names: string[]; playing: boolean; disabled: boolean;
  inventory: (Inventory & { connected: Connected }) | undefined;
  // The plan in play may leave out kinds of breakdown, and with them what the repairer needs.
  faults: unknown;
}>();
const emit = defineEmits<{ send: [command: Command] }>();

const WHAT: Partial<Record<Capability, string>> = {
  'steer2d': 'Steers', 'haptic': 'Feels', 'private-screen': 'Reads the engine on', 'pick-colour': 'Tightens with',
  'dial': 'Sets the pressure with', 'sense-colour': 'Fits new parts with',
};
const kit = computed(() => (props.inventory ? bindCockpit(props.inventory, props.inventory.connected, props.faults) : []));
const roles = computed(() => cockpitRoles(props.faults).map(role => ({ ...role, bound: kit.value.filter(item => item.role === role.id) })));
// The parent stands in when the repairer has no device for something.
const standIn = computed(() => kit.value.some(item => item.role === 'repairer' && (item.kind === 'parent' || item.kind === null)));
const repair = (kind: 'tighten' | 'part', colour: typeof PART_COLOURS[number]) => emit('send', { type: 'cockpit-repair', action: { kind, colour } });
</script>

<template>
  <section class="panel" aria-labelledby="cockpit-heading">
    <h2 id="cockpit-heading">Cockpit</h2>
    <p>
      Flying: <strong>{{ (direction.pilot === 'left' ? names[0] : names[1]) || `${direction.pilot} seat` }}</strong>
      (the {{ direction.pilot }} seat). Player 1 sits on the left, player 2 on the right.
    </p>
    <div class="levers">
      <button type="button" :disabled="disabled" @click="emit('send', { type: 'cockpit-swap' })">Swap pilots</button>
      <button type="button" :disabled="disabled || !playing" @click="emit('send', { type: 'cockpit-break' })">Break something</button>
      <button type="button" :disabled="disabled || !playing" @click="emit('send', { type: 'cockpit-fix' })">Fix everything</button>
    </div>
    <h3>The kit</h3>
    <dl class="kit-list">
      <template v-for="role in roles" :key="role.id">
        <dt>{{ role.name }}</dt>
        <dd>
          <span v-for="item in role.bound" :key="item.capability" :class="item.kind ? (item.kind === 'parent' ? 'you' : '') : item.required === 'required' ? 'missing' : 'optional'">
            {{ WHAT[item.capability] }}
            {{ item.kind === 'parent' ? 'you (stand in below)' : item.kind ? MANIFESTS[item.kind].name : item.required === 'required' ? 'nothing here yet' : 'nothing (optional)' }}{{ item.notes && item.kind !== 'parent' ? ` (${item.notes})` : '' }}<br>
          </span>
        </dd>
      </template>
    </dl>
    <details :open="standIn">
      <summary>Stand in for the repairer</summary>
      <p class="hint">When the repairer shows you a part, or has no buttons, press for them.</p>
      <div class="levers">
        <button v-for="colour in PART_COLOURS" :key="`part-${colour}`" type="button" class="small" :disabled="disabled || !playing" @click="repair('part', colour)">New {{ colour }} part</button>
      </div>
      <div class="levers">
        <button v-for="colour in PART_COLOURS" :key="`tighten-${colour}`" type="button" class="small" :disabled="disabled || !playing" @click="repair('tighten', colour)">Tighten {{ colour }}</button>
      </div>
    </details>
    <p class="hint">Something also breaks by itself every 15 to 30 seconds. Wrong repairs make the craft shake; fixing calms it. The kit follows the inventory on the setup page and what is connected now.</p>
  </section>
</template>
