<script setup lang="ts">
import LabFeedback from './LabFeedback.vue';
import { QUIET_OUTPUT, type DualSenseOutput, type MicLed, type TriggerEffect } from '#shared/dualsense.ts';
import type { Command } from '#shared/protocol.ts';

// What every controller on the TV shows: the DualSense's light bar, lights, rumble and adaptive triggers.
// Other gamepads take the rumble only.
const props = defineProps<{ output: DualSenseOutput; disabled: boolean }>();
const emit = defineEmits<{ send: [command: Command] }>();

type Trigger = 'l2' | 'r2';
const MODES: TriggerEffect['mode'][] = ['off', 'resistance', 'section', 'vibration'];
const EFFECTS: Record<TriggerEffect['mode'], TriggerEffect> = {
  off: { mode: 'off' },
  resistance: { mode: 'resistance', start: 0.2, force: 0.7 },
  section: { mode: 'section', start: 0.3, end: 0.6, force: 0.8 },
  vibration: { mode: 'vibration', start: 0.1, amplitude: 0.7, frequency: 30 },
};
// The numbers each effect takes, with their range.
const FIELDS: Record<string, { label: string; max: number; step: number }> = {
  start: { label: 'Starts at', max: 1, step: 0.05 }, end: { label: 'Ends at', max: 1, step: 0.05 },
  force: { label: 'Force', max: 1, step: 0.05 }, amplitude: { label: 'Strength', max: 1, step: 0.05 }, frequency: { label: 'Hz', max: 255, step: 1 },
};

const set = (change: Partial<DualSenseOutput>) => emit('send', { type: 'lab-pad', output: { ...props.output, ...change } });
const hex = (n: number) => n.toString(16).padStart(2, '0');
const colour = () => `#${hex(props.output.lightbar.r)}${hex(props.output.lightbar.g)}${hex(props.output.lightbar.b)}`;
function setColour(value: string) {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(value.slice(i, i + 2), 16));
  set({ lightbar: { r, g, b } });
}
const fields = (effect: TriggerEffect) => Object.keys(effect).filter(key => key !== 'mode');
const setField = (trigger: Trigger, key: string, value: number) => set({ [trigger]: { ...props.output[trigger], [key]: value } as TriggerEffect });
</script>

<template>
  <section class="panel" aria-labelledby="lab-controllers-heading">
    <h2 id="lab-controllers-heading">Controllers</h2>
    <fieldset class="choices" :disabled="disabled">
      <legend>Light bar</legend>
      <label><input type="color" :value="colour()" @input="setColour(($event.target as HTMLInputElement).value)"> {{ colour() }}</label>
    </fieldset>
    <fieldset class="choices" :disabled="disabled">
      <legend>Player lights</legend>
      <label v-for="n in [0, 1, 2, 3, 4]" :key="n">
        <input type="radio" name="player" :checked="output.player === n" @change="set({ player: n })"> {{ n || 'off' }}
      </label>
    </fieldset>
    <fieldset class="choices" :disabled="disabled">
      <legend>Mic light</legend>
      <label v-for="led in (['off', 'on', 'pulse'] as MicLed[])" :key="led">
        <input type="radio" name="mic" :checked="output.micLed === led" @change="set({ micLed: led })"> {{ led }}
      </label>
    </fieldset>
    <fieldset :disabled="disabled">
      <legend>Rumble</legend>
      <label class="volume">Strong (left) <input type="range" min="0" max="1" step="0.05" :value="output.rumble.left" @input="set({ rumble: { ...output.rumble, left: Number(($event.target as HTMLInputElement).value) } })"></label>
      <label class="volume">Light (right) <input type="range" min="0" max="1" step="0.05" :value="output.rumble.right" @input="set({ rumble: { ...output.rumble, right: Number(($event.target as HTMLInputElement).value) } })"></label>
    </fieldset>
    <fieldset v-for="trigger in (['l2', 'r2'] as Trigger[])" :key="trigger" :disabled="disabled">
      <legend>{{ trigger.toUpperCase() }} trigger</legend>
      <label class="assign">
        <span>Effect</span>
        <select :value="output[trigger].mode" @change="set({ [trigger]: EFFECTS[($event.target as HTMLSelectElement).value as TriggerEffect['mode']] })">
          <option v-for="mode in MODES" :key="mode" :value="mode">{{ mode }}</option>
        </select>
      </label>
      <label v-for="key in fields(output[trigger])" :key="key" class="volume">
        {{ FIELDS[key].label }}
        <input type="range" min="0" :max="FIELDS[key].max" :step="FIELDS[key].step" :value="(output[trigger] as Record<string, number>)[key]" @input="setField(trigger, key, Number(($event.target as HTMLInputElement).value))">
      </label>
    </fieldset>
    <div class="levers">
      <button type="button" :disabled="disabled" @click="emit('send', { type: 'lab-pad', output: QUIET_OUTPUT })">All quiet</button>
    </div>
    <p class="hint">The TV shows every controller it can see. Plug a DualSense into the Pi with a USB cable; over Bluetooth it is not read yet. The trigger effects follow community notes and are not yet checked on a real controller.</p>
    <LabFeedback />
  </section>
</template>
