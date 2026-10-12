<script setup lang="ts">
import { computed } from 'vue';
import { GAME_TITLES } from '../../shared/protocol.ts';
import type { Status, ThrottleFlag } from '../../shared/protocol.ts';

const props = defineProps<{ status: Status | undefined }>();

const FLAG_LABELS: Record<ThrottleFlag, string> = {
  'under-voltage': 'under-voltage', 'frequency-capped': 'frequency capped',
  throttled: 'throttled', 'soft-temperature-limit': 'soft temperature limit',
};
const TV_LABELS = { waiting: 'Waiting for the director', playing: 'Playing', paused: 'Paused', won: 'Won' };

const gb = (bytes: number) => `${(bytes / 1e9).toFixed(1)} GB`;
function duration(seconds: number): string {
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return days ? `${days} d ${hours} h` : hours ? `${hours} h ${minutes} min` : `${minutes} min`;
}

type Level = 'ok' | 'warn' | 'bad' | 'unknown';
type Row = { label: string; value: string; level: Level };

const pi = computed<Row[]>(() => {
  const health = props.status?.health;
  if (!health) return [];
  const { memory, disk, throttle, wifi, temperatureC } = health;
  const used = 1 - memory.availableBytes / memory.totalBytes;
  return [
    {
      label: 'Temperature',
      value: temperatureC === null ? 'unknown' : `${temperatureC.toFixed(1)} °C`,
      // The Pi 5 starts throttling at 80 °C and caps clocks harder at 85 °C.
      level: temperatureC === null ? 'unknown' : temperatureC >= 80 ? 'bad' : temperatureC >= 70 ? 'warn' : 'ok',
    },
    {
      label: 'Power',
      value: !throttle ? 'unknown'
        : throttle.now.length ? `Now: ${throttle.now.map(flag => FLAG_LABELS[flag]).join(', ')}`
        : throttle.sinceBoot.length ? `Earlier since boot: ${throttle.sinceBoot.map(flag => FLAG_LABELS[flag]).join(', ')}`
        : 'No warnings since boot',
      level: !throttle ? 'unknown' : throttle.now.length ? 'bad' : throttle.sinceBoot.length ? 'warn' : 'ok',
    },
    {
      label: 'Load',
      value: `${health.load.map(value => value.toFixed(2)).join(' · ')} on ${health.cpus} cores`,
      level: health.load[0] > health.cpus ? 'warn' : 'ok',
    },
    { label: 'Memory', value: `${gb(memory.totalBytes - memory.availableBytes)} of ${gb(memory.totalBytes)} used`, level: used > 0.9 ? 'warn' : 'ok' },
    {
      label: 'Disk',
      value: disk ? `${gb(disk.freeBytes)} free of ${gb(disk.totalBytes)}` : 'unknown',
      level: !disk ? 'unknown' : disk.freeBytes < 2e9 ? 'warn' : 'ok',
    },
    {
      label: 'Wi-Fi',
      value: wifi ? `${wifi.signalDbm} dBm on ${wifi.device}` : 'unknown',
      level: !wifi ? 'unknown' : wifi.signalDbm < -75 ? 'warn' : 'ok',
    },
    { label: 'Up for', value: `${duration(health.uptimeSeconds)} (server ${duration(health.serverUptimeSeconds)})`, level: 'ok' },
    { label: 'Release', value: health.release ?? 'development', level: 'ok' },
    { label: 'Stream Deck', value: props.status?.deck ? props.status.deck.model : 'not connected', level: props.status?.deck ? 'ok' : 'unknown' },
    {
      label: 'Phones',
      value: props.status?.devices.phones.length ? props.status.devices.phones.map(seat => `${seat} seat`).join(', ') : 'none',
      level: props.status?.devices.phones.length ? 'ok' : 'unknown',
    },
    { label: 'Pico panel', value: props.status?.devices.panels ? 'connected' : 'not connected', level: props.status?.devices.panels ? 'ok' : 'unknown' },
  ];
});

const tv = computed<Row[]>(() => {
  const status = props.status;
  if (!status) return [];
  const report = status.tv;
  if (!report) {
    const seen = status.tvSeenSecondsAgo === null ? 'never reported' : `last seen ${duration(status.tvSeenSecondsAgo)} ago`;
    return [{ label: 'Screen', value: `Not responding (${seen})`, level: 'bad' }];
  }
  return [
    { label: 'Game', value: `${GAME_TITLES[report.game]}: ${TV_LABELS[report.state]}`, level: report.state === 'paused' ? 'warn' : 'ok' },
    { label: 'Players', value: `${report.players} playing · ${report.score}`, level: 'ok' },
    {
      label: 'Controllers',
      value: report.controllers.length ? report.controllers.join(', ') : 'none connected',
      level: report.controllers.length ? 'ok' : 'warn',
    },
    // Below 55 frames a second the game feels sluggish on the TV.
    { label: 'Smoothness', value: `${report.fps} frames a second`, level: report.fps < 55 ? 'warn' : 'ok' },
    { label: 'Screen', value: report.viewport, level: 'ok' },
    { label: 'Sound', value: report.sound === 'on' ? 'On' : 'Muted', level: report.sound === 'on' ? 'ok' : 'warn' },
  ];
});
</script>

<template>
  <section class="panel" aria-labelledby="tv-heading">
    <h2 id="tv-heading">TV</h2>
    <p v-if="!status" class="empty">Waiting for the first report…</p>
    <dl>
      <template v-for="row in tv" :key="row.label">
        <dt>{{ row.label }}</dt>
        <dd :class="row.level">{{ row.value }}</dd>
      </template>
    </dl>
  </section>
  <section class="panel" aria-labelledby="pi-heading">
    <h2 id="pi-heading">Raspberry Pi</h2>
    <p v-if="!status" class="empty">Waiting for the first report…</p>
    <dl>
      <template v-for="row in pi" :key="row.label">
        <dt>{{ row.label }}</dt>
        <dd :class="row.level">{{ row.value }}</dd>
      </template>
    </dl>
  </section>
</template>
