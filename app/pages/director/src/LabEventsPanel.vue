<script setup lang="ts">
import type { LabEvent } from '#shared/lab.ts';
import { noteName } from '#shared/midi-profile.ts';

// What devices did in the lab, newest first, as the TV hears it. Kept only while this page is open.
defineProps<{ events: { event: LabEvent; at: number }[] }>();

function describe(event: LabEvent): string | undefined {
  switch (event.source) {
    case 'pico-panel': return `Pico panel: ${event.colour} pressed`;
    case 'stream-deck': return `Stream Deck: key ${event.key + 1} pressed`;
    case 'music-keyboard': {
      const [status = 0, first = 0, second = 0] = event.bytes;
      const type = status & 0xf0;
      if (type === 0x90 && second > 0) return `Music keyboard: ${noteName(first)} at velocity ${second}`;
      return type === 0xb0 ? `Music keyboard: control ${first} at ${second}` : undefined;
    }
    case 'phone': {
      const seat = event.seat ? `${event.seat} phone` : 'Phone';
      const report = event.report;
      if (report.kind === 'delay') return `${seat}: ${report.ms} ms to the Pi and back`;
      if (report.kind === 'colour' && report.colour) return `${seat}: camera sees ${report.colour}`;
      if (report.kind === 'object' && report.label) return `${seat}: camera sees ${report.label}`;
      return undefined;
    }
    case 'speaker': return `Speaker: ${event.step} after ${(event.ms / 1000).toFixed(1)} s`;
    case 'parent': return `Parent: ${event.ask.answer} after ${(event.ms / 1000).toFixed(1)} s`;
    case 'dev-lab': return `Pi: ${event.text}`;
    case 'tv': return `TV: ${event.text}`;
    case 'live-picture': return undefined;
  }
}
const time = (at: number) => new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
</script>

<template>
  <section class="panel" aria-labelledby="lab-events-heading">
    <h2 id="lab-events-heading">What happened</h2>
    <ol class="lab-events">
      <template v-for="item in events" :key="item.at + JSON.stringify(item.event)">
        <li v-if="describe(item.event)"><time>{{ time(item.at) }}</time> {{ describe(item.event) }}</li>
      </template>
    </ol>
    <p v-if="!events.length" class="hint">Presses, notes, phone readings and timings show here as they happen.</p>
  </section>
</template>
