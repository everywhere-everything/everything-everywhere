<script setup lang="ts">
import { computed, inject, onBeforeUnmount, ref, watch } from 'vue';
import type { Connection } from '../../shared/connection.ts';
import { WORD_SLOTS } from '../../shared/worlds.ts';
import { FETCH_OBJECTS, PART_COLOURS } from '../../shared/protocol.ts';
import type { CockpitDirection, Command, FetchObject, PartColour, RepairAction } from '../../shared/protocol.ts';
import { bindCockpit, cockpitRoles } from '../../shared/binding.ts';
import { MANIFESTS } from '../../shared/capabilities.ts';
import type { Capability, Connected, Inventory } from '../../shared/capabilities.ts';
import { translate, type MessageKey } from '../../shared/i18n.ts';

// The parent's levers in the cockpit, the kit it found for each player, and a stand-in for whatever is missing.
const props = defineProps<{
  direction: CockpitDirection; names: string[]; playing: boolean; disabled: boolean;
  inventory: (Inventory & { connected: Connected }) | undefined;
  // The plan in play may leave out kinds of breakdown, and with them what the repairer needs.
  faults: unknown;
}>();
const emit = defineEmits<{ send: [command: Command] }>();
// The craft and its crew go by their names in the family's world.
const { session, view } = inject<Connection>('connection')!;
const words = computed(() => session.value?.world.words.cockpit ?? WORD_SLOTS.cockpit);
const roleName = (id: string) => (id === 'pilot' ? words.value.pilot : id === 'repairer' ? words.value.repairer : id);

const WHAT: Partial<Record<Capability, string>> = {
  'steer2d': 'Steers', 'haptic': 'Feels', 'private-screen': 'Reads the engine on', 'pick-colour': 'Tightens with',
  'dial': 'Sets the pressure with', 'sense-colour': 'Fits new parts with', 'sense-object': 'Finds objects with',
};
const kit = computed(() => (props.inventory ? bindCockpit(props.inventory, props.inventory.connected, props.faults) : []));
const roles = computed(() => cockpitRoles(props.faults).map(role => ({ ...role, bound: kit.value.filter(item => item.role === role.id) })));
// The parent stands in when the repairer has no device for something.
const standIn = computed(() => kit.value.some(item => item.role === 'repairer' && (item.kind === 'parent' || item.kind === null)));
const objectName = (object: FetchObject) => translate('en', `object.${object}` as MessageKey);

// What the engine needs now, as the TV reports it, so the parent standing in knows what to press.
const engine = computed(() => {
  const now = view.value;
  if (!now || now.state === 'waiting') return 'The engine is not running yet.';
  if (now.state === 'landed') return 'The flight is over.';
  const fault = now.fault;
  if (!fault) return now.malfunction ? `The engine is running, but the craft is still shaking (level ${now.malfunction}). It calms down by itself.` : 'The engine is running smoothly. Nothing to repair.';
  switch (fault.kind) {
    case 'loose': return `The ${fault.colour} part is loose. Tighten ${fault.colour} three times.`;
    case 'worn': return `The ${fault.colour} part is worn out. Fit a new ${fault.colour} part.`;
    case 'fetch': return `The ${fault.colour} part needs swapping. Show ${fault.object ? objectName(fault.object) : 'an object'}.`;
    case 'pressure': return `The pressure is wrong. Set the dial until the needle sits in the green zone (${Math.round((now.closeness ?? 0) * 100)}% close) and hold it for a second.`;
  }
});

// What happened to the last press, worked out from the next engine view: fixed, made worse, or no change.
const outcome = ref('');
let pending: { said: string; fault: boolean; malfunction: number } | undefined;
let waiting: ReturnType<typeof setTimeout> | undefined;
function press(action: RepairAction, said: string) {
  emit('send', { type: 'cockpit-repair', action });
  pending = { said, fault: view.value?.fault != null, malfunction: view.value?.malfunction ?? 0 };
  outcome.value = `Sent: ${said}.`;
  clearTimeout(waiting);
  waiting = setTimeout(() => {
    if (pending) outcome.value = `Sent: ${pending.said}. Nothing changed yet; a loose part needs three turns, and a dial needs a second.`;
    pending = undefined;
  }, 1500);
}
watch(view, now => {
  if (!pending || !now) return;
  if (pending.fault && !now.fault) outcome.value = `Fixed! (${pending.said})`;
  else if (now.malfunction > pending.malfunction) outcome.value = `Wrong: ${pending.said} made the craft shake more.`;
  else return;
  clearTimeout(waiting);
  pending = undefined;
});
onBeforeUnmount(() => clearTimeout(waiting));

const tighten = (colour: PartColour) => press({ kind: 'tighten', colour }, `tighten ${colour}`);
const fitPart = (colour: PartColour) => press({ kind: 'part', colour }, `a new ${colour} part`);
const showObject = (object: FetchObject) => press({ kind: 'object', object }, `${objectName(object)} shown to the camera`);
const dial = ref(0.5);
let lastDial = 0;
function turn(settle: boolean) {
  const now = performance.now();
  if (!settle && now - lastDial < 80) return;
  lastDial = now;
  emit('send', { type: 'cockpit-repair', action: { kind: 'dial', level: dial.value } });
  if (settle) outcome.value = `Dial set to ${Math.round(dial.value * 100)}%.`;
}
</script>

<template>
  <div class="live-game">
    <p>
      Flying: <strong>{{ (direction.pilot === 'left' ? names[0] : names[1]) || `${direction.pilot} seat` }}</strong>
      (the {{ direction.pilot }} seat). Player 1 sits on the left, player 2 on the right.
    </p>
    <div class="levers">
      <button type="button" :disabled="disabled" @click="emit('send', { type: 'cockpit-swap' })">Swap {{ words.pilot.toLowerCase() }}s</button>
      <button type="button" :disabled="disabled || !playing" @click="emit('send', { type: 'cockpit-break' })">Break something</button>
      <button type="button" :disabled="disabled || !playing" @click="emit('send', { type: 'cockpit-fix' })">Fix everything</button>
    </div>
    <h3>The kit</h3>
    <dl class="kit-list">
      <template v-for="role in roles" :key="role.id">
        <dt>{{ roleName(role.id) }}</dt>
        <dd>
          <span v-for="item in role.bound" :key="item.capability" :class="item.kind ? (item.kind === 'parent' ? 'you' : '') : item.required === 'required' ? 'missing' : 'optional'">
            {{ WHAT[item.capability] }}
            {{ item.kind === 'parent' ? 'you (stand in below)' : item.kind ? MANIFESTS[item.kind].name : item.required === 'required' ? 'nothing here yet' : 'nothing (optional)' }}{{ item.notes && item.kind !== 'parent' ? ` (${item.notes})` : '' }}<br>
          </span>
        </dd>
      </template>
    </dl>
    <details :open="standIn">
      <summary>Stand in for the {{ words.repairer.toLowerCase() }}</summary>
      <p class="hint">When the {{ words.repairer.toLowerCase() }} has no buttons, dial or camera, press for them. The pilot tells you what is wrong, and so does this line:</p>
      <p class="engine" role="status"><strong>{{ playing ? engine : 'Start the game to repair the engine.' }}</strong></p>
      <div class="levers">
        <button v-for="colour in PART_COLOURS" :key="`tighten-${colour}`" type="button" class="small" :disabled="disabled || !playing" @click="tighten(colour)">Tighten {{ colour }}</button>
      </div>
      <div class="levers">
        <button v-for="colour in PART_COLOURS" :key="`part-${colour}`" type="button" class="small" :disabled="disabled || !playing" @click="fitPart(colour)">New {{ colour }} part</button>
      </div>
      <label class="dial">
        Pressure dial
        <input v-model.number="dial" type="range" min="0" max="1" step="0.01" :disabled="disabled || !playing" @input="turn(false)" @change="turn(true)">
      </label>
      <div class="levers">
        <button v-for="object in FETCH_OBJECTS" :key="object" type="button" class="small" :disabled="disabled || !playing" @click="showObject(object)">Show {{ objectName(object) }}</button>
      </div>
      <p v-if="outcome" class="outcome" role="status" aria-live="polite">{{ outcome }}</p>
    </details>
    <p class="hint">Something also breaks by itself every 15 to 30 seconds. Wrong repairs make the craft shake; fixing calms it. The kit follows the inventory on the setup page and what is connected now.</p>
  </div>
</template>
