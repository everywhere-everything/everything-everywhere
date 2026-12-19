<script setup lang="ts">
import { computed, inject, onBeforeUnmount, ref, watch } from 'vue';
import type { Connection } from '#shared/connection.ts';
import { WORD_SLOTS } from '#shared/worlds.ts';
import { FETCH_OBJECTS, HUNT_COLOURS, PART_COLOURS } from '#shared/protocol.ts';
import type { CockpitDirection, Command, FaultKind, FetchObject, HuntColour, PartColour, RepairAction } from '#shared/protocol.ts';
import { bindCockpit, cockpitRoles } from '#games/cockpit/casting.ts';
import { MANIFESTS } from '#devices/capabilities.ts';
import type { Capability, Connected, Inventory } from '#devices/capabilities.ts';
import { translate, type MessageKey } from '#shared/i18n.ts';
import { COCKPIT_LEVELS } from '#games/cockpit/levels.ts';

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

// What the director can break on purpose, besides anything at all. One breakdown at a time, as in play.
const BREAKS: { kind: FaultKind; label: string }[] = [
  { kind: 'loose', label: 'Reset code' }, { kind: 'pressure', label: 'Pressure' },
  { kind: 'worn', label: 'Worn part' }, { kind: 'fetch', label: 'Object to find' },
];

// Each job, then the device that does it: "Reset codes: Pico button panel".
const WHAT: Partial<Record<Capability, string>> = {
  'steer2d': 'Steering', 'haptic': 'Shaking', 'private-screen': 'Engine readout', 'pick-colour': 'Reset codes',
  'dial': 'Pressure', 'sense-colour': 'New parts', 'sense-object': 'Objects to find',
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
  if (now.state === 'landed') return 'The flight is over: docked at the station.';
  if (now.state === 'crashed') return now.wreck === 'engine' ? 'The engine blew up: it stayed broken too long. The flight is over.' : 'The craft hit an asteroid. The flight is over.';
  const fault = now.fault;
  if (!fault) return 'The engine is running smoothly. Nothing to repair.';
  const fuse = now.fuse !== null ? ` It blows up in ${now.fuse} s.` : '';
  return `${repairNeeded(now, fault)}${fuse}`;
});
function repairNeeded(now: NonNullable<typeof view.value>, fault: NonNullable<NonNullable<typeof view.value>['fault']>): string {
  switch (fault.kind) {
    case 'loose': return `The ${fault.colour} part needs its reset code: ${fault.code?.join(' ') ?? '…'} (${fault.entered ?? 0} digits in).`;
    case 'worn': return `The ${fault.colour} part is worn out. Show something ${fault.hunt ?? 'of the right colour'}.`;
    case 'fetch': return `The ${fault.colour} part needs swapping. Show ${fault.object ? objectName(fault.object) : 'an object'}.`;
    case 'pressure': return `The pressure is off. Set the dial until the needle sits in the green zone (${Math.round((now.closeness ?? 0) * 100)}% close) and hold it for a second.`;
  }
}

// What happened to the last press, worked out from the next engine view: fixed, or nothing.
const outcome = ref('');
let pending: { said: string; fault: boolean } | undefined;
let waiting: ReturnType<typeof setTimeout> | undefined;
function press(action: RepairAction, said: string) {
  emit('send', { type: 'cockpit-repair', action });
  pending = { said, fault: view.value?.fault != null };
  outcome.value = `Sent: ${said}.`;
  clearTimeout(waiting);
  waiting = setTimeout(() => {
    if (pending) outcome.value = `Sent: ${pending.said}. Nothing changed yet; a reset code needs all five digits, and a dial needs a second.`;
    pending = undefined;
  }, 1500);
}
watch(view, now => {
  if (!pending || !now) return;
  if (pending.fault && !now.fault) outcome.value = `Fixed! (${pending.said})`;
  else if (now.repair?.outcome === 'wrong') outcome.value = `Wrong digit: ${pending.said}. The code starts again.`;
  else if (now.repair?.outcome === 'nothing') outcome.value = `That did nothing: ${pending.said}. Check the colour and the way of fixing.`;
  else return;
  clearTimeout(waiting);
  pending = undefined;
});
onBeforeUnmount(() => clearTimeout(waiting));

const key = (colour: PartColour) => press({ kind: 'tighten', colour }, `key ${PART_COLOURS.indexOf(colour) + 1}`);
const fitPart = (colour: HuntColour) => press({ kind: 'part', colour }, `something ${colour} shown`);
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
      <button type="button" :disabled="disabled" @click="emit('send', { type: 'cockpit-swap' })">Ask them to swap seats</button>
      <button type="button" :disabled="disabled || !playing" @click="emit('send', { type: 'cockpit-break' })">Break something</button>
      <button v-for="kind in BREAKS" :key="kind.kind" type="button" class="small" :disabled="disabled || !playing" @click="emit('send', { type: 'cockpit-break', kind: kind.kind })">{{ kind.label }}</button>
      <button type="button" :disabled="disabled || !playing" @click="emit('send', { type: 'cockpit-fix' })">Fix everything</button>
    </div>
    <!-- The ladder: docking safely opens the next level; the parent can set any level here. -->
    <label class="assign"><span>Level</span>
      <select :value="session?.cockpitLevel ?? 1" :disabled="disabled" @change="emit('send', { type: 'cockpit-level', level: Number(($event.target as HTMLSelectElement).value) })">
        <option v-for="(item, index) in COCKPIT_LEVELS" :key="index" :value="index + 1">{{ index + 1 }}. {{ item.name.en }}</option>
      </select>
    </label>
    <p class="hint">{{ session?.plan?.game === 'cockpit' ? `The game plan "${session.plan.title}" sets up the flight while it is active, in place of the level.` : `${COCKPIT_LEVELS[(session?.cockpitLevel ?? 1) - 1].news.en} Docking safely opens the next level; a crash tries the same level again.` }}</p>
    <h3>The kit</h3>
    <dl class="kit-list">
      <template v-for="role in roles" :key="role.id">
        <dt>{{ roleName(role.id) }}</dt>
        <dd>
          <span v-for="item in role.bound" :key="item.capability" :class="item.kind ? (item.kind === 'parent' ? 'you' : '') : item.required === 'required' ? 'missing' : 'optional'">
            {{ WHAT[item.capability] }}:
            {{ item.kind === 'parent' ? 'you (stand in below)' : item.kind ? MANIFESTS[item.kind].name : item.required === 'required' ? 'no device yet' : 'none (optional)' }}{{ item.notes && item.kind !== 'parent' ? ` (${item.notes})` : '' }}<br>
          </span>
        </dd>
      </template>
    </dl>
    <details :open="standIn">
      <summary>Stand in for the {{ words.repairer.toLowerCase() }}</summary>
      <p class="hint">When the {{ words.repairer.toLowerCase() }} has no buttons, dial or camera, press for them. The pilot tells you what is wrong, and so does this line:</p>
      <p class="engine" role="status"><strong>{{ playing ? engine : 'Start the game to repair the engine.' }}</strong></p>
      <div class="levers">
        <button v-for="colour in PART_COLOURS" :key="`tighten-${colour}`" type="button" class="small" :disabled="disabled || !playing" @click="key(colour)">Key {{ PART_COLOURS.indexOf(colour) + 1 }}</button>
      </div>
      <div class="levers">
        <button v-for="colour in HUNT_COLOURS" :key="`part-${colour}`" type="button" class="small" :disabled="disabled || !playing" @click="fitPart(colour)">Shows {{ colour }}</button>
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
    <p class="hint">Something also breaks by itself every 15 to 30 seconds. The longer a fault is left, the harder the craft shakes; fixing calms it at once. A reset code or the pressure left for 15 seconds, or a part or an object left for 30, blows up the engine; an asteroid hit ends the flight too. The kit follows the inventory on the setup page and what is connected now.</p>
  </div>
</template>
