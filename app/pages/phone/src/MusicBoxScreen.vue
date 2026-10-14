<script setup lang="ts">
import { computed, ref } from 'vue';
import type { Command, MusicBoxDirection, PartColour, Seat, ThingSlot, ThingStep } from '#shared/protocol.ts';
import { useTranslate } from '#shared/i18n-vue.ts';
import CameraScan from './CameraScan.vue';
import RowScan from './RowScan.vue';

// A phone in Music Box changes the song's colour with its camera, or plays a row of things lined up in front of
// it. The phone by the left seat plays its row as Thing 1, the one by the right seat as Thing 2.
const props = defineProps<{ box: MusicBoxDirection; seat: Seat; playing: boolean }>();
const emit = defineEmits<{ send: [command: Command] }>();
const t = useTranslate();
const scanning = ref<'none' | 'colour' | 'row'>('none');
const slot = computed<ThingSlot>(() => (props.seat === 'left' ? 'thing-1' : 'thing-2'));

// The colour screen keeps reporting while a colour holds still; only a new one changes the song.
function colour(seen: PartColour) {
  if (seen !== props.box.colour) emit('send', { type: 'music-box-colour', colour: seen });
}
const row = (steps: ThingStep[]) => emit('send', { type: 'music-box-row', slot: slot.value, steps });
</script>

<template>
  <section class="music-box">
    <CameraScan v-if="scanning === 'colour'" :hint="t('musicBox.colourHint')" @part="colour" @close="scanning = 'none'" />
    <RowScan v-else-if="scanning === 'row'" @row="row" @close="scanning = 'none'" />
    <template v-else>
      <h1>{{ t('musicBox.title') }}</h1>
      <p v-if="!playing" class="hint">{{ t('musicBox.waiting') }}</p>
      <button type="button" class="big" @click="scanning = 'colour'">{{ t('musicBox.showColour') }}</button>
      <button type="button" class="big" @click="scanning = 'row'">{{ t('musicBox.lineUp', { slot: slot === 'thing-1' ? '1' : '2' }) }}</button>
      <button v-if="box.things[slot]" type="button" class="link" @click="emit('send', { type: 'music-box-clear', slot })">{{ t('musicBox.letGo') }}</button>
    </template>
  </section>
</template>
