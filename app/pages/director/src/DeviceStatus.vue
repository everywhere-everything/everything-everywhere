<script setup lang="ts">
import type { Connection } from '#shared/connection.ts';
import { gameTitle } from '#shared/worlds.ts';
import { computed, inject, ref, watch } from 'vue';
import { preferredUrl } from './qr.ts';
import QrCode from './QrCode.vue';
import type { Status, ThrottleFlag } from '#shared/protocol.ts';
import { PREFLIGHT_LABELS, type CheckedPart } from '#shared/preflight.ts';

const props = defineProps<{ status: Status | undefined }>();
// Games go by their names in the family's world.
const { session, link, phoneUrls, send } = inject<Connection>('connection')!;
const title = (game: Parameters<typeof gameTitle>[1]) => gameTitle(session.value?.world, game);

const FLAG_LABELS: Record<ThrottleFlag, string> = {
  'under-voltage': 'under-voltage', 'frequency-capped': 'frequency capped',
  throttled: 'throttled', 'soft-temperature-limit': 'soft temperature limit',
};
const TV_LABELS = { waiting: 'Waiting for the director', playing: 'Playing', paused: 'Paused', won: 'Won', lost: 'Crashed' };

const gb = (bytes: number) => `${(bytes / 1e9).toFixed(1)} GB`;
function duration(seconds: number): string {
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return days ? `${days} d ${hours} h` : hours ? `${hours} h ${minutes} min` : `${minutes} min`;
}

type Level = 'ok' | 'warn' | 'bad' | 'unknown';
type Row = { label: string; value: string; level: Level };

// The last preflight: which devices showed their part. One that stayed silent is worth a look before playing.
const preflight = computed(() => {
  const report = props.status?.preflight;
  if (!report) return undefined;
  const rows: Row[] = (Object.entries(report.results) as [CheckedPart, string][]).map(([part, result]) => ({
    label: PREFLIGHT_LABELS[part], value: result === 'answered' ? 'answered' : 'no answer', level: result === 'answered' ? 'ok' : 'warn',
  }));
  const at = new Date(report.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  return { rows, when: `${report.ended === 'skipped' ? 'Skipped' : 'Ran'} at ${at}` };
});

const pi = computed<Row[]>(() => {
  const health = props.status?.health;
  if (!health) return [];
  const { memory, disk, throttle, wifi, temperatureC, fan, power } = health;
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
      label: 'Power draw',
      value: !power ? '' : `${power.watts.toFixed(1)} W, not counting USB devices${power.supplyVolts === null ? '' : ` · supply ${power.supplyVolts.toFixed(2)} V`}`,
      // The Pi 5 reports under-voltage below about 4.63 V; below 4.8 V the supply is struggling.
      level: !power ? 'unknown' : power.supplyVolts !== null && power.supplyVolts < 4.8 ? 'warn' : 'ok',
    },
    {
      label: 'Fan',
      value: !fan ? '' : fan.rpm ? `${fan.rpm} rpm (${fan.percent}%)` : 'Off',
      // The fan should be running by 70 °C; still at that temperature means it may be stuck or unplugged.
      level: !fan ? 'unknown' : !fan.rpm && temperatureC !== null && temperatureC >= 70 ? 'warn' : 'ok',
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
      value: wifi ? `${wifi.signalDbm} dBm on ${wifi.device}${wifi.band ? `, ${wifi.band}` : ''}` : 'unknown',
      level: !wifi ? 'unknown' : wifi.signalDbm < -75 ? 'warn' : 'ok',
    },
    { label: 'Up for', value: `${duration(health.uptimeSeconds)} (server ${duration(health.serverUptimeSeconds)})`, level: 'ok' },
    { label: 'Release', value: health.release ?? 'development', level: 'ok' },
  // Only the Pi and the TV are required: anything absent or unreadable is left out rather than shown as missing.
  ].filter(row => row.level !== 'unknown');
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
    { label: 'Game', value: `${title(report.game)}: ${TV_LABELS[report.state]}`, level: report.state === 'paused' ? 'warn' : 'ok' },
    { label: 'Players', value: `${report.players} playing · ${report.score}`, level: 'ok' },
    // Below 55 frames a second the game feels sluggish on the TV.
    { label: 'Smoothness', value: `${report.fps} frames a second`, level: report.fps < 55 ? 'warn' : 'ok' },
    { label: 'Screen', value: report.viewport, level: 'ok' },
    { label: 'Sound', value: report.sound === 'on' ? 'On' : 'Muted', level: report.sound === 'on' ? 'ok' : 'warn' },
  ];
});

// Everything else that is connected; anything absent is left out.
const others = computed<Row[]>(() => {
  const status = props.status;
  if (!status) return [];
  return [
    { label: 'Directing', value: status.devices.directors.join(', '), level: status.devices.directors.length ? 'ok' : 'unknown' },
    { label: 'Controllers', value: status.tv?.controllers.join(', ') ?? '', level: status.tv?.controllers.length ? 'ok' : 'unknown' },
    { label: 'Stream Deck', value: status.deck?.model ?? '', level: status.deck ? 'ok' : 'unknown' },
    { label: 'Music keyboard', value: status.midi?.name ?? '', level: status.midi ? 'ok' : 'unknown' },
    { label: 'Pico panel', value: 'connected', level: status.devices.panels ? 'ok' : 'unknown' },
    ...(['printer', 'scanner'] as const).map(kind => {
      const device = status.paper[kind];
      const words = { ready: 'ready', busy: 'busy', 'needs-attention': 'needs attention', unreachable: 'not answering' } as const;
      return {
        label: kind === 'printer' ? 'Printer' : 'Scanner',
        value: device ? [device.name, words[device.state], ...device.notes].join(' · ') : '',
        level: !device ? 'unknown' : device.state === 'ready' || device.state === 'busy' ? 'ok' : 'warn',
      };
    }),
  ].filter(row => row.level !== 'unknown') as Row[];
});

const phonesHere = computed(() => props.status?.devices.phones ?? []);
const appUrl = computed(() => preferredUrl(phoneUrls.value));
// Music is chosen by the gamekeeper; here it can only be seen, stopped, resumed or made quieter.
const music = computed(() => (props.status?.music.spotify === 'ready' || props.status?.music.spotify === 'failing' ? props.status.music : undefined));
const keptNow = computed(() => Boolean(music.value?.playing?.uri && music.value.songs.kept.some(song => song.uri === music.value?.playing?.uri)));
const volume = ref(50);
watch(() => props.status?.music.volume, value => { if (value !== null && value !== undefined) volume.value = value; }, { immediate: true });
</script>

<template>
  <section class="panel devices" aria-labelledby="devices-heading">
    <h2 id="devices-heading">Device status</h2>
    <p v-if="!status" class="empty">Waiting for the first report…</p>
    <div v-else class="device-groups">
      <div>
        <h3>TV</h3>
        <dl><template v-for="row in tv" :key="row.label"><dt>{{ row.label }}</dt><dd :class="row.level">{{ row.value }}</dd></template></dl>
      </div>
      <div>
        <h3>Raspberry Pi</h3>
        <dl><template v-for="row in pi" :key="row.label"><dt>{{ row.label }}</dt><dd :class="row.level">{{ row.value }}</dd></template></dl>
      </div>
      <div v-if="others.length">
        <h3>Connected</h3>
        <dl><template v-for="row in others" :key="row.label"><dt>{{ row.label }}</dt><dd :class="row.level">{{ row.value }}</dd></template></dl>
      </div>
      <div v-if="preflight">
        <h3>Preflight</h3>
        <p class="hint">{{ preflight.when }}</p>
        <dl><template v-for="row in preflight.rows" :key="row.label"><dt>{{ row.label }}</dt><dd :class="row.level">{{ row.value }}</dd></template></dl>
      </div>
      <div v-if="music">
        <h3>Music</h3>
        <p v-if="music.error" class="hint warn">{{ music.error }}</p>
        <p>
          {{ music.playing ? (music.playing.paused ? 'Paused' : 'Playing') : 'Nothing playing' }}<template v-if="music.playing">: {{ music.playing.title }} · {{ music.playing.artist }}</template>
          <template v-if="music.device"> on {{ music.device }}</template>
        </p>
        <div class="levers">
          <button v-if="music.playing && !music.playing.paused" type="button" class="small" :disabled="link !== 'connected'" @click="send({ type: 'music-pause' })">Stop</button>
          <button v-else-if="music.playing" type="button" class="small" :disabled="link !== 'connected'" @click="send({ type: 'music-resume' })">Resume</button>
          <template v-if="music.playing?.uri">
            <button type="button" class="small" :disabled="link !== 'connected' || keptNow" @click="send({ type: 'music-keep-current', mood: '' })">{{ keptNow ? 'Kept' : 'Keep for this world' }}</button>
            <button type="button" class="small" :disabled="link !== 'connected'" @click="send({ type: 'music-ban-current' })">Not this one</button>
          </template>
        </div>
        <label class="volume"><span>Volume</span>
          <input v-model.number="volume" type="range" min="0" max="100" step="5" :disabled="link !== 'connected'" @change="send({ type: 'music-volume', percent: volume })">
        </label>
      </div>
      <div v-if="appUrl" class="phones">
        <h3>Phones</h3>
        <p v-if="phonesHere.length">{{ phonesHere.map(seat => `${seat} seat`).join(', ') }}</p>
        <QrCode :text="appUrl" />
        <p class="hint">Scan to join, then pick a seat. A phone new to the house needs the certificate from the setup page first.</p>
      </div>
    </div>
  </section>
</template>
