<script setup lang="ts">
import { computed, ref } from 'vue';
import type { Command } from '../../shared/protocol.ts';
import type { Place } from '../../shared/capabilities.ts';
import { MOTIFS } from '../../shared/motif.ts';
import { FONT_STACKS, MIN_CONTRAST, SHAPES, TYPES, WORD_SLOTS, contrast, gameTitle, paintPage, type World, type WorldSummary } from '../../shared/worlds.ts';

// The shelf of worlds and the active one. Every game and screen wears the active world; changing it here
// shows on this page straight away, and everywhere else once saved. Built-in worlds are copied, not changed.
const props = defineProps<{ worlds: WorldSummary[]; active: World; places: Place[]; disabled: boolean }>();
const emit = defineEmits<{ send: [command: Command] }>();
const editing = ref<World>();

const BY = { 'built-in': 'built in', parent: 'yours', builder: 'from the world builder' };
const PALETTE_LABELS = { paper: 'Paper', ink: 'Ink', accent: 'Accent', sky: 'Sky' };
const SLOT_LABELS: Record<string, string> = {
  craft: 'Craft', pilot: 'Pilot', repairer: 'Repairer', rings: 'Rings', station: 'Destination',
  critters: 'Things to catch', jar: 'Jar', gems: 'Things to collect', flag: 'Finish',
};

function edit() {
  const world = structuredClone(props.active);
  // A copy the parent edits is theirs, in the words they write; the built-in translations would hide their changes.
  delete world.translations;
  if (world.by === 'built-in') {
    const slug = world.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'world';
    Object.assign(world, { id: `${slug}-${Date.now().toString(36)}`, name: `${world.name} (ours)`, by: 'parent' });
  }
  // Every place in the home gets a line, named in the world or left empty.
  world.places = props.places.map(place => ({ place: place.name, as: world.places.find(item => item.place === place.name)?.as ?? '' }));
  editing.value = world;
}
// A preview on this page only, until it is saved.
const preview = () => { if (editing.value) paintPage(editing.value); };
function cancel() {
  editing.value = undefined;
  paintPage(props.active);
}
function save() {
  if (!editing.value) return;
  const world = { ...editing.value, places: editing.value.places.filter(item => item.as.trim()) };
  emit('send', { type: 'world-save', world });
  emit('send', { type: 'world-activate', id: world.id });
  editing.value = undefined;
}
const warnings = computed(() => {
  const palette = editing.value?.palette;
  if (!palette) return [];
  return [
    contrast(palette.paper, palette.ink) < MIN_CONTRAST && 'Ink on paper is hard to read; the Pi will keep the old pair.',
    contrast(palette.paper, palette.accent) < MIN_CONTRAST && 'Paper on the accent is hard to read; buttons will use the ink instead.',
    contrast(palette.sky, palette.ink) < MIN_CONTRAST && 'Ink on the sky is hard to read; headers will use the paper instead.',
  ].filter(Boolean) as string[];
});
</script>

<template>
  <section class="panel worlds" aria-labelledby="worlds-heading">
    <h2 id="worlds-heading">Worlds</h2>
    <p class="hint">Every game takes place in the active world, and every screen wears its colours, letters and words.</p>
    <ul class="plan-list">
      <li v-for="world in worlds" :key="world.id" :class="{ active: active.id === world.id }">
        <h3>{{ world.name }} <small>· {{ world.theme }} · {{ BY[world.by] }}</small></h3>
        <div class="levers">
          <button type="button" class="small" :disabled="disabled || active.id === world.id" @click="emit('send', { type: 'world-activate', id: world.id })">{{ active.id === world.id ? 'Active' : 'Go there' }}</button>
          <button v-if="world.by !== 'built-in'" type="button" class="small" :disabled="disabled" @click="emit('send', { type: 'world-delete', id: world.id })">Delete</button>
        </div>
      </li>
    </ul>
    <div class="levers world-actions">
      <button v-if="!editing" type="button" :disabled="disabled" @click="edit">{{ active.by === 'built-in' ? 'Make our own version' : `Change ${active.name}` }}</button>
    </div>

    <form v-if="editing" class="world-editor" @submit.prevent="save" @input="preview">
      <label><span>Name</span><input v-model="editing.name" maxlength="60" required></label>
      <label><span>Kind</span><input v-model="editing.theme" maxlength="60" placeholder="space, a mossy wood, a candy town…"></label>
      <label><span>Motif</span>
        <select v-model="editing.motif"><option v-for="motif in MOTIFS" :key="motif" :value="motif">{{ motif }}</option></select>
      </label>
      <label class="stacked">What is true here
        <textarea v-model="editing.lore" rows="3" maxlength="600" />
      </label>
      <fieldset>
        <legend>Colours</legend>
        <div class="choices">
          <label v-for="(label, key) in PALETTE_LABELS" :key="key" class="colour-pick"><input v-model="editing.palette[key]" type="color"> {{ label }}</label>
        </div>
        <p v-for="warning in warnings" :key="warning" class="hint warn">{{ warning }}</p>
      </fieldset>
      <fieldset>
        <legend>Letters and corners</legend>
        <div class="choices">
          <label v-for="type in TYPES" :key="type"><input v-model="editing.type" type="radio" name="world-type" :value="type"> <span :style="{ fontFamily: FONT_STACKS[type] }">{{ type }}</span></label>
        </div>
        <div class="choices">
          <label v-for="shape in SHAPES" :key="shape"><input v-model="editing.shape" type="radio" name="world-shape" :value="shape"> {{ shape }}</label>
        </div>
      </fieldset>
      <fieldset v-for="(slots, game) in WORD_SLOTS" :key="game">
        <legend>Words: {{ gameTitle(undefined, game) }}</legend>
        <label v-for="(usual, slot) in slots" :key="slot">
          <span>{{ SLOT_LABELS[slot] }}</span>
          <input v-model="(editing.words[game] as Record<string, string>)[slot]" maxlength="30" :placeholder="usual">
        </label>
      </fieldset>
      <fieldset v-if="editing.places.length">
        <legend>Places in this world</legend>
        <label v-for="item in editing.places" :key="item.place">
          <span>{{ item.place }}</span>
          <input v-model="item.as" maxlength="40" placeholder="what it is called here">
        </label>
      </fieldset>
      <p v-else class="hint">Name places on the inventory to give them a name in this world.</p>
      <div class="actions">
        <button type="submit" :disabled="disabled">Save and go there</button>
        <button type="button" @click="cancel">Cancel</button>
      </div>
    </form>
  </section>
</template>
