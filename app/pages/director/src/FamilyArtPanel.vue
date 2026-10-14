<script setup lang="ts">
import { computed, ref } from 'vue';
import { FAMILY_ART_PATH, PICTURES, VOICE_CUES, nextTake, type FamilyArtStatus, type VoiceCue } from '#shared/family-art.ts';
import { pictureToPng, recordingToWav, removeFamilyFile, saveFamilyFile } from './family-upload.ts';

// The children's drawings, the background photo and the family's voice takes, kept in the Pi's data folder only.
const props = defineProps<{ familyArt: FamilyArtStatus | undefined; disabled: boolean }>();

const files = computed(() => props.familyArt?.files ?? []);
const has = (name: string) => files.value.some(file => file.name === name);
const takes = (cue: VoiceCue) => files.value.filter(file => file.name.startsWith(`sounds/${cue}-`));
const scans = computed(() => files.value.filter(file => file.name.startsWith('scans/')));
const CUE_WORDS: Record<VoiceCue, string> = { start: 'Start', jump: 'Jump', fall: 'Fall', diamond: 'Diamond', win: 'Win' };
const busy = ref(false);
const problem = ref('');
// Bumped after each change, so a replaced picture is shown afresh.
const version = ref(0);

async function run(work: () => Promise<void>) {
  busy.value = true;
  problem.value = '';
  try { await work(); version.value++; } catch (caught) { problem.value = caught instanceof Error ? caught.message : 'That did not work.'; }
  busy.value = false;
}
function choose(event: Event): File | undefined {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  return file;
}
function addPicture(name: string, event: Event) {
  const file = choose(event);
  if (!file) return;
  void run(async () => saveFamilyFile(name, await pictureToPng(file, name === 'background.png' ? 'as-photographed' : 'cut-out')));
}
function addTake(cue: VoiceCue, event: Event) {
  const file = choose(event);
  const name = nextTake(files.value, cue, 'wav');
  if (!file) return;
  if (!name) { problem.value = 'That cue has as many takes as it can hold.'; return; }
  void run(async () => saveFamilyFile(name, await recordingToWav(file)));
}
function play(name: string) {
  void new Audio(`${FAMILY_ART_PATH}/${name}`).play();
}
</script>

<template>
  <section class="panel family-art" aria-labelledby="family-art-heading">
    <h2 id="family-art-heading">Family art and voices</h2>
    <p class="hint">Kept on the Pi only: never in the code, the image or anywhere online. The games use their own outlines and tones for anything missing.</p>
    <ul class="pictures">
      <li v-for="picture in PICTURES" :key="picture.name">
        <img v-if="has(picture.name)" :src="`${FAMILY_ART_PATH}/${picture.name}?v=${version}`" alt="" />
        <span v-else class="empty-picture">none</span>
        <span>{{ picture.label }}</span>
        <label class="button small" :class="{ disabled: disabled || busy }">
          {{ has(picture.name) ? 'Replace' : 'Add' }}
          <input type="file" accept="image/*" hidden :disabled="disabled || busy" @change="addPicture(picture.name, $event)" />
        </label>
        <button v-if="has(picture.name)" type="button" class="small" :disabled="disabled || busy" @click="run(() => removeFamilyFile(picture.name))">Remove</button>
      </li>
    </ul>
    <p class="hint">Drawings: a photo of the drawing on white paper works; the paper is made see-through. The platformer's outlines are fitted to the first family's drawings, so a new drawing may stand a little off.</p>
    <dl class="takes">
      <template v-for="cue in VOICE_CUES" :key="cue">
        <dt>{{ CUE_WORDS[cue] }}</dt>
        <dd>
          <span v-for="(take, i) in takes(cue)" :key="take.name" class="take">
            <button type="button" class="small" @click="play(take.name)">Play {{ i + 1 }}</button>
            <button type="button" class="small" :aria-label="`Remove take ${i + 1}`" :disabled="disabled || busy" @click="run(() => removeFamilyFile(take.name))">×</button>
          </span>
          <label class="button small" :class="{ disabled: disabled || busy }">
            Add a recording
            <input type="file" accept="audio/*" hidden :disabled="disabled || busy" @change="addTake(cue, $event)" />
          </label>
        </dd>
      </template>
    </dl>
    <p class="hint">Recordings: one word or sound per file, from the phone's voice memos or any recording. A cue with several takes plays a different one each time.</p>
    <template v-if="scans.length">
      <h3>Scans</h3>
      <ul class="scans">
        <li v-for="scan in scans" :key="scan.name">
          <img :src="`${FAMILY_ART_PATH}/${scan.name}`" :alt="scan.name" loading="lazy" />
          <button type="button" class="small" :disabled="disabled || busy" @click="run(() => removeFamilyFile(scan.name))">Remove</button>
        </li>
      </ul>
    </template>
    <p v-if="problem" class="hint warn" role="alert">{{ problem }}</p>
  </section>
</template>
