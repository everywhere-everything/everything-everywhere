<script setup lang="ts">
import { computed, ref, watchEffect } from 'vue';
import { SEATS } from '#shared/protocol.ts';
import type { Feeling, Seat } from '#shared/protocol.ts';
import { useConnection } from '#shared/connection.ts';
import { WORD_SLOTS } from '#shared/worlds.ts';
import MotifSky from '#shared/MotifSky.vue';
import PilotScreen from '#games/cockpit/phone/PilotScreen.vue';
import RepairScreen from '#games/cockpit/phone/RepairScreen.vue';
import PreflightFlash from './PreflightFlash.vue';
import JambackScreen from '#games/jamback/phone/JambackScreen.vue';
import LabScreen from './LabScreen.vue';
import LivePicture from './LivePicture.vue';
import MadscanScreen from '#games/madscan/phone/MadscanScreen.vue';
import { readySoundOnTouch } from '#shared/tune.ts';
import { provideTranslate } from '#shared/i18n-vue.ts';
import { GAME_TITLES, roomOf } from '#shared/i18n.ts';

// The preflight's tune can only play once the phone has been touched.
readySoundOnTouch();

// Which seat this phone sits next to is remembered on the phone; it only matters for comfort.
const SEAT_KEY = 'machine-room-seat';
function remembered(): Seat | undefined {
  try { return SEATS.find(item => item === localStorage.getItem(SEAT_KEY)); } catch { return undefined; }
}
const seat = ref<Seat | undefined>(remembered());
const { link, session, view, phoneUrls, kit, send, onInput, onLabEvent, onPictureSignal } = useConnection(
  () => (seat.value ? { type: 'hello', device: 'phone', seat: seat.value } : undefined),
);

function choose(value: Seat | undefined) {
  seat.value = value;
  try { if (value) localStorage.setItem(SEAT_KEY, value); else localStorage.removeItem(SEAT_KEY); } catch { /* private mode */ }
  if (value) send({ type: 'hello', device: 'phone', seat: value });
}

const t = provideTranslate(() => session.value?.language);
watchEffect(() => { document.documentElement.lang = session.value?.language ?? 'nl'; });
watchEffect(() => { if (session.value) document.title = roomOf(session.value.people, session.value.language); });

const role = computed(() => (session.value?.cockpit.pilot === seat.value ? 'pilot' : 'repair'));
const inCockpit = computed(() => session.value?.game === 'cockpit');
// The craft and its crew go by their names in the family's world.
const words = computed(() => session.value?.world.words.cockpit ?? WORD_SLOTS.cockpit);

// The pilot's "better" and "worse" pop up big on the repairer's phone, with a buzz where phones can.
const feeling = ref<Feeling>();
let clear: ReturnType<typeof setTimeout> | undefined;
onInput(input => {
  if (input.kind !== 'feedback' || role.value !== 'repair') return;
  feeling.value = input.feeling;
  navigator.vibrate?.(input.feeling === 'better' ? [80] : [200, 80, 200]);
  clearTimeout(clear);
  clear = setTimeout(() => { feeling.value = undefined; }, 1600);
});
</script>

<template>
  <main :class="role">
    <p v-if="link !== 'connected'" class="banner" role="status">
      {{ link === 'connecting' ? t('link.connecting') : t('link.lost') }}
    </p>

    <section v-if="!seat" class="seats">
      <h1>{{ t('seat.which') }}</h1>
      <button v-for="item in SEATS" :key="item" class="big" type="button" @click="choose(item)">
        {{ item === 'left' ? t('seat.left') : t('seat.right') }}
      </button>
    </section>

    <PreflightFlash v-else-if="session?.phase === 'preflight' && session.preflight" :session="session" @send="send" />

    <LabScreen v-else-if="session?.lab?.experiment === 'phone'" :lab="session.lab" :listen="onLabEvent" @send="send" />

    <LivePicture v-else-if="session?.lab?.experiment === 'live-picture'" :listen="onLabEvent" @send="send" />

    <MadscanScreen v-else-if="session?.game === 'madscan'" :madscan="session.madscan" :seat="seat" :playing="session.phase === 'playing'" :listen="onPictureSignal" @send="send" />

    <JambackScreen v-else-if="session?.game === 'jamback'" :box="session.jamback" :seat="seat" :playing="session.phase === 'playing'" @send="send" />

    <section v-else-if="!inCockpit" class="idle">
      <MotifSky v-if="session" :motif="session.world.motif" :ink="session.world.palette.ink" :accent="session.world.palette.accent" />
      <p v-if="session" class="room-name">{{ roomOf(session.people, session.language) }}</p>
      <h1 v-if="session" class="world-name">{{ session.world.name }}</h1>
      <p>{{ t('phone.waiting', { title: GAME_TITLES[session?.language ?? 'nl'][session?.game ?? 'cockpit'] }) }}</p>
    </section>

    <PilotScreen v-else-if="role === 'pilot'" :view="view" :words="words" :playing="session?.phase === 'playing'" @send="send" />
    <RepairScreen v-else :view="view" :words="words" :playing="session?.phase === 'playing'" :feeling="feeling" :phone-urls="phoneUrls" :kit="kit" :listen="onPictureSignal" @send="send" />

    <footer v-if="seat">
      {{ seat === 'left' ? t('seat.leftShort') : t('seat.rightShort') }}<template v-if="inCockpit"> · {{ (role === 'pilot' ? words.pilot : words.repairer).toLowerCase() }}</template>
      · <button type="button" class="link" @click="choose(undefined)">{{ t('seat.change') }}</button>
    </footer>
  </main>
</template>
