<script setup lang="ts">
import { computed, inject, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue';
import type { Connection } from '#shared/connection.ts';
import { FETCH_OBJECTS, HUNT_COLOURS, PART_COLOURS } from '#shared/protocol.ts';
import type { FaultKind, FetchObject, Feeling, RepairAction } from '#shared/protocol.ts';
import { MANIFESTS, type Capability, type Connected, type DeviceKind } from '#shared/capabilities.ts';
import { accepts, bind, cockpitKit, cockpitRoles } from '#shared/binding.ts';
import { colourName, objectName, setLanguage, type Language } from '#shared/i18n.ts';
import { BUILT_IN_WORLDS, localised } from '#shared/worlds.ts';
import { DEFAULT_SETTINGS, DT, SECOND, fuseLeft, secondsLeft, unrest, type CockpitSettings } from '../../../tv/games/cockpit/src/world.ts';
import { render } from '../../../tv/games/cockpit/src/render.ts';
import { missionStep, missionText } from '../../../tv/games/cockpit/src/mission.ts';
import { cockpitView } from '../../../tv/games/cockpit/src/view.ts';
import { autopilot, begin, branch, firstDifference, inputFor, isTake, record, replayTo, SCENARIOS, SCENARIO_TITLES, step } from '../../../tv/games/cockpit/src/flow.ts';
import type { Difference, Lever, Moment, Run, Scenario, Take, TakeInput } from '../../../tv/games/cockpit/src/flow.ts';
import type { FromFrame, ToFrame } from './frame.ts';
import { COCKPIT_LEVELS, cockpitLevel } from '#shared/levels.ts';
import './bench.css';

// The flow bench: the cockpit's real world, TV picture and phone screens on one laptop, without the Pi.
// Start from any moment, pause and step, scrub back through what happened, and try any kit of devices.

// The language, and the world that names the crew and colours the sky: the family's own until changed here.
const { session } = inject<Connection>('connection')!;
const language = ref<Language>(session.value?.language ?? 'nl');
const worldId = ref('family');
const familyWorld = computed(() => session.value?.world ?? BUILT_IN_WORLDS[0]);
const world = computed(() => localised(worldId.value === 'family' ? familyWorld.value : BUILT_IN_WORLDS.find(item => item.id === worldId.value) ?? BUILT_IN_WORLDS[0], language.value));
// The family's language arrives with the first message from the Pi.
let tookFamilyLanguage = false;
watch(() => session.value?.language, value => { if (value && !tookFamilyLanguage) { language.value = value; tookFamilyLanguage = true; } }, { immediate: true });
watch(language, value => setLanguage(value), { immediate: true });

// Where the flight starts, and the plan parameters it flies with.
const scenario = ref<Scenario>('loose');
const seed = ref(1);
const seconds = ref(DEFAULT_SETTINGS.seconds);
const gapMin = ref(DEFAULT_SETTINGS.faultGap.min);
const gapMax = ref(DEFAULT_SETTINGS.faultGap.max);
const FAULT_KINDS: FaultKind[] = ['loose', 'worn', 'pressure', 'fetch'];
const faults = ref<FaultKind[]>([...DEFAULT_SETTINGS.faults]);
const fuseQuick = ref(DEFAULT_SETTINGS.fuse.quick);
const fuseSearch = ref(DEFAULT_SETTINGS.fuse.search);
const codeLength = ref(DEFAULT_SETTINGS.codeLength);
const asteroidGap = ref(DEFAULT_SETTINGS.asteroidGap);
const settings = computed<CockpitSettings>(() => ({
  seconds: seconds.value, faultGap: { min: gapMin.value, max: Math.max(gapMin.value, gapMax.value) }, faults: [...faults.value],
  fuse: { quick: fuseQuick.value, search: fuseSearch.value }, codeLength: codeLength.value, asteroidGap: asteroidGap.value,
}));
// A level on the ladder fills in all of the settings above, which can then be changed one by one.
function useLevel(number: number) {
  const given = cockpitLevel(number).settings;
  seconds.value = given.seconds; gapMin.value = given.faultGap.min; gapMax.value = given.faultGap.max; faults.value = [...given.faults];
  fuseQuick.value = given.fuse.quick; fuseSearch.value = given.fuse.search; codeLength.value = given.codeLength; asteroidGap.value = given.asteroidGap;
}

// The kit in the room: the same casting as the real cockpit decides which device does which repair.
const BENCH_DEVICES = ['dualsense', 'gamepad', 'keyboard', 'phone', 'pico-panel', 'stream-deck', 'music-keyboard'] as const;
type BenchDevice = typeof BENCH_DEVICES[number];
const counts = ref<Record<BenchDevice, number>>({ dualsense: 1, gamepad: 0, keyboard: 0, phone: 2, 'pico-panel': 1, 'stream-deck': 1, 'music-keyboard': 0 });
const parentAt = ref<'present' | 'absent'>('present');
const PRESETS: { name: string; counts: Partial<Record<BenchDevice, number>> }[] = [
  { name: 'Full kit', counts: { dualsense: 1, phone: 2, 'pico-panel': 1, 'stream-deck': 1 } },
  { name: 'Phones only', counts: { phone: 2 } },
  { name: 'Controller and Stream Deck', counts: { dualsense: 1, 'stream-deck': 1 } },
  { name: 'Two controllers', counts: { dualsense: 2 } },
  { name: 'Keyboard only', counts: { keyboard: 1 } },
];
const usePreset = (preset: typeof PRESETS[number]) => { counts.value = { ...Object.fromEntries(BENCH_DEVICES.map(kind => [kind, 0])) as Record<BenchDevice, number>, ...preset.counts }; };
const devices = computed<Connected>(() => ({ tv: 1, pi: 1, ...counts.value, parent: parentAt.value === 'present' ? 1 : 0 }));
const bound = computed(() => bind(cockpitRoles(settings.value.faults), devices.value));
const kit = computed(() => cockpitKit(bound.value));
const deviceName = (kind: DeviceKind | null) => (kind ? MANIFESTS[kind].name : 'nothing');
// A player's phone is on the bench only when the kit gives that player one.
const phoneFor = (role: 'pilot' | 'repairer') => bound.value.some(item => item.role === role && item.kind === 'phone');

// Who flies: the autopilot, the arrow keys, or nobody.
const pilotMode = ref<'autopilot' | 'keys' | 'still'>('autopilot');
const transport = ref<'playing' | 'paused'>('paused');
const speed = ref(1);

// The simulation lives outside Vue's reactivity; `cursor`, `reached` and `timeline` mirror it for the page.
let take: Take;
let run: Run;
let start = 0;
let reachedTick = 0;
const cursor = ref(0);
const reached = ref(0);
const startTick = ref(0);
const timeline = shallowRef<Moment[]>([]);
const readout = shallowRef({ engine: '', fuse: '', malfunction: 0, unrest: 0, dial: 0, rings: 0, left: 0, flight: 'flying', wreck: '' });
let pending: { actions: RepairAction[]; notes: string[]; horn: boolean; lever?: Lever } = { actions: [], notes: [], horn: false };
const keys = new Set<string>();
let hornUntil = 0;

function restart() {
  take = { scenario: scenario.value, seed: seed.value, settings: settings.value, inputs: [] };
  run = begin(take);
  start = run.world.tick;
  reachedTick = start;
  timeline.value = [];
  pending = { actions: [], notes: [], horn: false };
  sync();
}

function sync() {
  if (restored && performance.now() - rememberedAt > 500) remember();
  cursor.value = run.world.tick;
  reached.value = reachedTick;
  startTick.value = start;
  const w = run.world;
  readout.value = {
    engine: w.fault ? `${w.fault.colour} ${w.fault.kind}${w.fault.kind === 'loose' ? `, code ${w.fault.code.join(' ')}, ${w.fault.entered} in` : ''}${w.fault.kind === 'worn' ? `, find ${w.fault.hunt}` : ''}${w.fault.kind === 'fetch' ? ` (${w.fault.object})` : ''}${w.fault.kind === 'pressure' ? `, target ${w.fault.target.toFixed(2)}` : ''}` : 'running smoothly',
    fuse: fuseLeft(w) === null ? '—' : `${fuseLeft(w)!.toFixed(1)} s`, wreck: w.wreck ?? '',
    malfunction: w.malfunction, unrest: Math.round(unrest(w) * 10) / 10, dial: Math.round(w.dial * 100) / 100, rings: w.collected, left: secondsLeft(w), flight: w.flight,
  };
}

const round = (value: number) => Math.round(value * 100) / 100;
function pilotNow(): { x: number; y: number } {
  if (pilotMode.value === 'autopilot') return autopilot(run.world);
  if (pilotMode.value === 'still') return { x: 0, y: 0 };
  const axis = (minus: string, plus: string) => (keys.has(plus) ? 1 : 0) - (keys.has(minus) ? 1 : 0);
  return { x: axis('ArrowLeft', 'ArrowRight'), y: axis('ArrowUp', 'ArrowDown') };
}

// One tick. At the end of what has been played, inputs are recorded; further back, the take plays itself,
// until someone does something there, which starts a new branch from that moment.
function tickOnce() {
  if (run.world.flight !== 'flying') return;
  const acting = pending.actions.length > 0 || pending.notes.length > 0 || pending.horn || pending.lever !== undefined || (pilotMode.value === 'keys' && keys.size > 0);
  if (run.world.tick < reachedTick && acting) {
    take = branch(take, run.world.tick);
    reachedTick = run.world.tick;
    timeline.value = run.moments;
  }
  if (run.world.tick >= reachedTick) {
    const input: TakeInput = { tick: run.world.tick };
    const pilot = pilotNow();
    if (round(pilot.x) !== run.pilot.x || round(pilot.y) !== run.pilot.y) input.pilot = { x: round(pilot.x), y: round(pilot.y) };
    if (pending.actions.length) input.actions = pending.actions;
    if (pending.notes.length) input.notes = pending.notes;
    if (pending.horn) input.horn = true;
    if (pending.lever) input.lever = pending.lever;
    pending = { actions: [], notes: [], horn: false };
    const given = Object.keys(input).length > 1;
    if (given) take = record(take, input);
    run = step(run, given ? input : undefined);
    reachedTick = run.world.tick;
    timeline.value = run.moments;
  } else {
    run = step(run, inputFor(take, run));
  }
  if (run.world.events.some(event => event.kind === 'horn')) hornUntil = performance.now() + 900;
}

function stepTicks(count: number) {
  for (let i = 0; i < count; i++) tickOnce();
  sync();
}
function seek(tick: number) {
  run = replayTo(take, Math.max(start, Math.min(reachedTick, tick)));
  sync();
}

// A repair from a device: it counts only when that device is the one cast for it, as in the real cockpit.
const ACTION_WORDS = (action: RepairAction) => action.kind === 'tighten' ? `key ${PART_COLOURS.indexOf(action.colour) + 1} (${action.colour})` : action.kind === 'part' ? `show ${action.colour}`
  : action.kind === 'object' ? `show ${action.object}` : `dial to ${action.level.toFixed(2)}`;
function offer(device: DeviceKind, action: RepairAction) {
  if (accepts(kit.value, action.kind, device)) {
    pending.actions.push(action);
    if (action.kind !== 'dial') pending.notes.push(`${deviceName(device)}: ${ACTION_WORDS(action)}`);
  } else {
    const note = `${deviceName(device)}: ${action.kind === 'dial' ? 'dial' : ACTION_WORDS(action)} ignored, ${deviceName(kit.value[action.kind])} does that`;
    if (pending.notes.at(-1) !== note) pending.notes.push(note);
  }
  settle();
}
// While paused, whatever was just done happens at once: the bench steps one tick, so it shows straight away.
function settle() {
  if (transport.value === 'paused') stepTicks(1);
  else sync();
}
const pull = (lever: Lever) => { pending.lever = lever; settle(); };

// The phones: the real phone screens in frames, told what the TV would tell them.
const pilotFrame = ref<HTMLIFrameElement>();
const repairFrame = ref<HTMLIFrameElement>();
const feeling = ref<Feeling | null>(null);
let feelingTimer: ReturnType<typeof setTimeout> | undefined;
let lastShared = '';
function share() {
  const message: ToFrame = { view: cockpitView(run.world, false, run.repair, 0), kit: kit.value, words: world.value.words.cockpit, language: language.value, feeling: feeling.value, playing: true };
  const text = JSON.stringify(message);
  if (text === lastShared) return;
  lastShared = text;
  for (const frame of [pilotFrame.value, repairFrame.value]) frame?.contentWindow?.postMessage(JSON.parse(text), location.origin);
}
const reshare = () => { lastShared = ''; };
function onFrameMessage(event: MessageEvent) {
  if (event.origin !== location.origin) return;
  const { role, command } = event.data as FromFrame;
  if (command.type === 'cockpit-repair' && role === 'repair') offer('phone', command.action);
  if (command.type === 'cockpit-horn') { pending.horn = true; settle(); }
  if (command.type === 'cockpit-feedback') {
    feeling.value = command.feeling;
    pending.notes.push(`Pilot's phone: ${command.feeling}`);
    clearTimeout(feelingTimer);
    feelingTimer = setTimeout(() => { feeling.value = null; }, 1600);
    settle();
  }
}

// The TV picture, drawn by the cockpit's own renderer.
const canvas = ref<HTMLCanvasElement>();
function draw(time: number) {
  const ctx = canvas.value?.getContext('2d');
  if (!ctx) return;
  const fault = run.world.fault;
  render(ctx, run.world, {
    pilotName: world.value.words.cockpit.pilot, hornUntil, now: time, best: 0, sky: world.value.palette.sky, notice: null, level: null, camera: null,
    mission: { job: missionText(fault), step: missionStep(fault, kit.value, world.value.words.cockpit.repairer) },
  });
}

let last = 0;
let accumulator = 0;
let frameId = 0;
function frame(time: number) {
  const elapsed = last ? Math.min((time - last) / 1000, 0.1) : 0;
  last = time;
  if (transport.value === 'playing') {
    accumulator += elapsed * speed.value;
    while (accumulator >= DT && run.world.flight === 'flying') { tickOnce(); accumulator -= DT; }
    if (run.world.flight !== 'flying') transport.value = 'paused';
  } else accumulator = 0;
  draw(time);
  share();
  sync();
  frameId = requestAnimationFrame(frame);
}

// Keys: arrows fly when the pilot is on keys; 1–4 tighten and Shift+1–4 fit a part (as the keyboard);
// [ and ] turn the dial; space plays and pauses; full stop steps one tick.
const typing = (event: KeyboardEvent) => event.target instanceof HTMLElement && ['INPUT', 'SELECT', 'TEXTAREA'].includes(event.target.tagName) && !(event.target as HTMLInputElement).type?.match(/range|radio|checkbox/);
function onKeyDown(event: KeyboardEvent) {
  if (typing(event)) return;
  if (event.code.startsWith('Arrow')) { keys.add(event.code); event.preventDefault(); }
  const digit = /^Digit([1-4])$/.exec(event.code);
  if (digit) offer('keyboard', { kind: event.shiftKey ? 'part' : 'tighten', colour: PART_COLOURS[Number(digit[1]) - 1] });
  if (event.code === 'BracketLeft' || event.code === 'BracketRight') offer('keyboard', { kind: 'dial', level: Math.max(0, Math.min(1, run.world.dial + (event.code === 'BracketLeft' ? -0.05 : 0.05))) });
  if (event.code === 'Space') { transport.value = transport.value === 'playing' ? 'paused' : 'playing'; event.preventDefault(); }
  if (event.code === 'Period' && transport.value === 'paused') stepTicks(1);
  if (event.code === 'KeyH') { pending.horn = true; settle(); }
}
const onKeyUp = (event: KeyboardEvent) => keys.delete(event.code);

onMounted(() => {
  restart();
  window.addEventListener('message', onFrameMessage);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  frameId = requestAnimationFrame(frame);
});
onBeforeUnmount(() => {
  cancelAnimationFrame(frameId);
  clearTimeout(feelingTimer);
  window.removeEventListener('message', onFrameMessage);
  window.removeEventListener('keydown', onKeyDown);
  window.removeEventListener('keyup', onKeyUp);
});
// A new start, seed or plan begins a new take.
watch([scenario, seed, settings], () => { transport.value = 'paused'; restart(); });

// The pretend devices: each device in the kit, with a control for each kind of repair it could do.
const REPAIRS: { capability: Capability; title: string }[] = [
  { capability: 'pick-colour', title: 'Code keys' }, { capability: 'dial', title: 'Pressure dial' },
  { capability: 'sense-colour', title: 'Show a colour' }, { capability: 'sense-object', title: 'Show an object' },
];
const KIND_OF: Record<string, RepairAction['kind']> = { 'pick-colour': 'tighten', dial: 'dial', 'sense-colour': 'part', 'sense-object': 'object' };
const pretend = computed(() => {
  const kinds: DeviceKind[] = [...BENCH_DEVICES.filter(kind => kind !== 'phone' && counts.value[kind] > 0), ...(parentAt.value === 'present' ? ['parent' as const] : [])];
  return kinds.map(kind => ({
    kind,
    // The parent's stand-in on the director can do every repair.
    repairs: REPAIRS.filter(repair => kind === 'parent' || MANIFESTS[kind].offers.some(offer => offer.capability === repair.capability))
      .map(repair => ({ ...repair, cast: kit.value[KIND_OF[repair.capability]] === kind })),
  }));
});
const pretendObject = ref<FetchObject>('cup');
const dialLevels = ref<Record<string, number>>({});

// A take can be copied out and pasted back, to share a moment or keep it for later.
async function copyTake() {
  await navigator.clipboard.writeText(JSON.stringify(take));
}
// Puts a take on the bench: its start, its plan and its inputs. The watcher above restarts the bench on the
// next tick, so the take is put in after it. With the moments of an earlier flight of the same take, the new
// flight is compared with them.
let gone = false;
function useTake(given: Take, earlier?: Remembered) {
  scenario.value = given.scenario; seed.value = given.seed;
  seconds.value = given.settings.seconds; gapMin.value = given.settings.faultGap.min; gapMax.value = given.settings.faultGap.max; faults.value = [...given.settings.faults];
  const fallback = DEFAULT_SETTINGS;
  fuseQuick.value = given.settings.fuse?.quick ?? fallback.fuse.quick; fuseSearch.value = given.settings.fuse?.search ?? fallback.fuse.search;
  codeLength.value = given.settings.codeLength ?? fallback.codeLength; asteroidGap.value = given.settings.asteroidGap ?? fallback.asteroidGap;
  setTimeout(() => {
    // The bench may have been replaced by a newer one (the code changed again) before this ran.
    if (gone) return;
    take = given;
    run = begin(take);
    start = run.world.tick;
    const replay = replayTo(take, Math.max(start, earlier?.reached ?? given.inputs.at(-1)?.tick ?? start));
    reachedTick = replay.world.tick;
    timeline.value = replay.moments;
    changed.value = earlier ? firstDifference(earlier.moments, timeline.value) : null;
    restored = true;
    if (earlier) seek(earlier.at); else sync();
  });
}
function loadTake() {
  const text = prompt('Paste a take');
  if (!text) return;
  try {
    const given = JSON.parse(text);
    if (!isTake(given)) throw new Error('not a take');
    useTake(given);
  } catch {
    alert('That is not a take from the flow bench.');
  }
}

// The take is kept in this tab while the bench is open. When the code changes, the bench is rebuilt and
// takes the same take back, and says where the flight now goes differently (Build mode, decision 112).
const REMEMBERED = 'machine-room-flow-bench';
let restored = false;
let rememberedAt = 0;
const changed = ref<Difference | null>(null);
type Remembered = { take: Take; moments: Moment[]; reached: number; at: number };
function remember() {
  rememberedAt = performance.now();
  try { sessionStorage.setItem(REMEMBERED, JSON.stringify({ take, moments: timeline.value, reached: reachedTick, at: run.world.tick } satisfies Remembered)); } catch { /* storage full or blocked: the bench still works */ }
}
function recall(): Remembered | null {
  try {
    const saved = JSON.parse(sessionStorage.getItem(REMEMBERED) ?? 'null');
    return isTake(saved?.take) && Array.isArray(saved.moments) && typeof saved.reached === 'number' && typeof saved.at === 'number' ? saved : null;
  } catch { return null; }
}
const earlier = recall();
if (!earlier) restored = true;
const rememberIfReady = () => { if (restored) remember(); };
onMounted(() => {
  window.addEventListener('pagehide', rememberIfReady);
  if (earlier) useTake(earlier.take, earlier);
});
onBeforeUnmount(() => {
  window.removeEventListener('pagehide', rememberIfReady);
  rememberIfReady();
  gone = true;
});

// The latest thing that happened, with its time, so every press shows what it did.
const latest = computed(() => timeline.value.filter(moment => moment.tick <= cursor.value && moment.kind !== 'ring' && moment.kind !== 'missed').at(-1) ?? null);
const time = (tick: number) => ((tick - startTick.value) / SECOND).toFixed(1);
const showRings = ref<'shown' | 'hidden'>('hidden');
const moments = computed(() => timeline.value.filter(moment => showRings.value === 'shown' || (moment.kind !== 'ring' && moment.kind !== 'missed')));
</script>

<template>
  <div class="bench">
    <header class="bench-head">
      <h1>Cockpit flow bench</h1>
      <p class="hint">The real cockpit world, TV picture and phone screens, run here on this computer. Nothing reaches the Pi or the TV.</p>
      <p v-if="changed" class="changed" role="status">
        The code changed, and the same take now goes differently from {{ time(changed.tick) }} s.
        Before: {{ changed.before ? `${changed.before.text} at ${time(changed.before.tick)} s` : 'nothing more happened' }}.
        Now: {{ changed.after ? `${changed.after.text} at ${time(changed.after.tick)} s` : 'nothing more happens' }}.
        <button type="button" class="small" @click="seek(changed.tick - SECOND / 2)">Go to that moment</button>
        <button type="button" class="small" @click="changed = null">Dismiss</button>
      </p>
    </header>

    <section class="stage">
      <div class="tv">
        <canvas ref="canvas" width="1280" height="720" aria-label="The TV picture" />
        <div class="transport">
          <button type="button" @click="seek(startTick)" title="Back to the start">⏮</button>
          <button type="button" class="play" @click="transport = transport === 'playing' ? 'paused' : 'playing'">{{ transport === 'playing' ? '⏸ Pause' : '▶ Play' }}</button>
          <button type="button" :disabled="transport === 'playing'" @click="stepTicks(1)" title="One tick (full stop)">+1 tick</button>
          <button type="button" :disabled="transport === 'playing'" @click="stepTicks(SECOND)">+1 s</button>
          <label>Speed
            <select v-model.number="speed"><option v-for="value in [0.25, 0.5, 1, 2, 4]" :key="value" :value="value">{{ value }}×</option></select>
          </label>
          <input class="scrub" type="range" :min="startTick" :max="Math.max(reached, startTick + 1)" :value="cursor" aria-label="Moment in the flight" @input="seek(Number(($event.target as HTMLInputElement).value))">
          <span class="clock">{{ time(cursor) }} s / {{ time(reached) }} s</span>
        </div>
        <p class="latest" role="status">{{ latest ? `${time(latest.tick)} s · ${latest.text}` : 'Nothing has happened yet.' }}</p>
        <p class="hint">
          <template v-if="cursor < reached">Playing back what happened. Doing anything here starts a new branch from this moment. </template>
          <template v-if="readout.flight !== 'flying'">{{ readout.flight === 'crashed' ? (readout.wreck === 'engine' ? 'The engine blew up.' : 'Crashed into an asteroid.') : 'Docked: the flight is over.' }} </template>
          Space plays and pauses, full stop steps, arrows fly (pilot on keys), 1–4 code keys, Shift+1–4 show a colour, [ ] dial, H toots.
        </p>
      </div>
      <div class="phones">
        <figure v-if="phoneFor('pilot')">
          <figcaption>{{ world.words.cockpit.pilot }}</figcaption>
          <iframe ref="pilotFrame" src="/director/flow/phone.html?role=pilot" :title="`${world.words.cockpit.pilot}: phone`" @load="reshare" />
        </figure>
        <figure v-if="phoneFor('repairer')">
          <figcaption>{{ world.words.cockpit.repairer }}</figcaption>
          <iframe ref="repairFrame" src="/director/flow/phone.html?role=repair" :title="`${world.words.cockpit.repairer}: phone`" @load="reshare" />
        </figure>
        <p v-if="!phoneFor('pilot') && !phoneFor('repairer')" class="hint">No phones in this kit.</p>
      </div>
    </section>

    <div class="layout">
      <section class="panel">
        <h2>Start</h2>
        <label class="row">Moment
          <select v-model="scenario"><option v-for="item in SCENARIOS" :key="item" :value="item">{{ SCENARIO_TITLES[item] }}</option></select>
        </label>
        <label class="row">Seed <input v-model.number="seed" type="number" min="1" max="9999"></label>
        <label class="row">Language
          <select v-model="language"><option value="en">English</option><option value="nl">Nederlands</option></select>
        </label>
        <label class="row">World
          <select v-model="worldId">
            <option value="family">The family's world ({{ familyWorld.name }})</option>
            <option v-for="item in BUILT_IN_WORLDS" :key="item.id" :value="item.id">{{ item.name }}</option>
          </select>
        </label>
        <fieldset class="choices">
          <legend>Pilot</legend>
          <label><input v-model="pilotMode" type="radio" value="autopilot"> Autopilot</label>
          <label><input v-model="pilotMode" type="radio" value="keys"> Arrow keys</label>
          <label><input v-model="pilotMode" type="radio" value="still"> Hands off</label>
        </fieldset>
        <div class="levers">
          <button type="button" class="small" @click="restart(); transport = 'paused'">Start again</button>
          <button type="button" class="small" @click="pull('break')">Director: break something</button>
          <button type="button" class="small" @click="pull('fix')">Director: fix everything</button>
        </div>
      </section>

      <section class="panel">
        <h2>Engine</h2>
        <dl>
          <dt>Engine</dt><dd>{{ readout.engine }}</dd>
          <dt>Boom in</dt><dd>{{ readout.fuse }}</dd>
          <dt>Malfunction</dt><dd>{{ readout.malfunction }}</dd>
          <dt>Shove</dt><dd>{{ readout.unrest }}× (grip falls above 1×)</dd>
          <dt>Dial</dt><dd>{{ readout.dial }}</dd>
          <dt>Rings</dt><dd>{{ readout.rings }}</dd>
          <dt>Time left</dt><dd>{{ readout.left }} s</dd>
        </dl>
        <h2 class="gap">Plan</h2>
        <div class="levers">
          <button v-for="(item, index) in COCKPIT_LEVELS" :key="index" type="button" class="small" :title="item.news.en" @click="useLevel(index + 1)">Level {{ index + 1 }}</button>
        </div>
        <label class="row">Seconds of flight <input v-model.number="seconds" type="number" min="30" max="300" step="10"></label>
        <label class="row">Fewest seconds between breakdowns <input v-model.number="gapMin" type="number" min="8" max="60"></label>
        <label class="row">Most seconds between breakdowns <input v-model.number="gapMax" type="number" min="10" max="90"></label>
        <label class="row">Seconds before a code or the pressure blows up <input v-model.number="fuseQuick" type="number" min="8" max="60"></label>
        <label class="row">Seconds before a camera job blows up <input v-model.number="fuseSearch" type="number" min="15" max="90"></label>
        <label class="row">Digits in a reset code <input v-model.number="codeLength" type="number" min="3" max="8"></label>
        <label class="row">Seconds between asteroids <input v-model.number="asteroidGap" type="number" min="2" max="20"></label>
        <fieldset class="choices">
          <legend>Kinds of breakdown</legend>
          <label v-for="kind in FAULT_KINDS" :key="kind"><input v-model="faults" type="checkbox" :value="kind"> {{ kind }}</label>
        </fieldset>
      </section>

      <section class="panel">
        <h2>Kit</h2>
        <div class="levers">
          <button v-for="preset in PRESETS" :key="preset.name" type="button" class="small" @click="usePreset(preset)">{{ preset.name }}</button>
        </div>
        <label v-for="kind in BENCH_DEVICES" :key="kind" class="row">{{ MANIFESTS[kind].name }}
          <input v-model.number="counts[kind]" type="number" min="0" :max="kind === 'phone' || kind === 'dualsense' ? 2 : 1">
        </label>
        <label class="row">A parent at the director
          <select v-model="parentAt"><option value="present">Yes</option><option value="absent">No</option></select>
        </label>
        <dl class="gap">
          <dt>Reset code</dt><dd>{{ deviceName(kit.tighten) }}</dd>
          <dt>Pressure</dt><dd>{{ deviceName(kit.dial) }}</dd>
          <dt>New part</dt><dd>{{ deviceName(kit.part) }}</dd>
          <dt>Object</dt><dd>{{ deviceName(kit.object) }}</dd>
        </dl>
      </section>

      <section class="panel">
        <h2>Pretend devices</h2>
        <p class="hint">Every device in the kit, with what it could do. Only the one cast for a repair counts; the others show up in the timeline as ignored.</p>
        <div v-for="device in pretend" :key="device.kind" class="device">
          <h3>{{ deviceName(device.kind) }}</h3>
          <div v-for="repair in device.repairs" :key="repair.capability" class="repair-row" :class="{ cast: repair.cast }">
            <span>{{ repair.title }}<small v-if="repair.cast"> (cast)</small></span>
            <template v-if="repair.capability === 'pick-colour' || repair.capability === 'sense-colour'">
              <button v-for="colour in (repair.capability === 'pick-colour' ? PART_COLOURS : HUNT_COLOURS)" :key="colour" type="button" class="swatch" :class="colour" :aria-label="`${repair.title} ${colour}`"
                @click="offer(device.kind, { kind: repair.capability === 'pick-colour' ? 'tighten' : 'part', colour })">{{ repair.capability === 'pick-colour' ? `${PART_COLOURS.indexOf(colour) + 1} ` : '' }}{{ colourName(colour) }}</button>
            </template>
            <input v-else-if="repair.capability === 'dial'" type="range" min="0" max="1" step="0.01" :value="dialLevels[device.kind] ?? 0.5"
              @input="dialLevels[device.kind] = Number(($event.target as HTMLInputElement).value); offer(device.kind, { kind: 'dial', level: dialLevels[device.kind] })">
            <template v-else>
              <select v-model="pretendObject"><option v-for="object in FETCH_OBJECTS" :key="object" :value="object">{{ objectName(object) }}</option></select>
              <button type="button" class="small" @click="offer(device.kind, { kind: 'object', object: pretendObject })">Show</button>
            </template>
          </div>
        </div>
      </section>

      <section class="panel timeline">
        <h2>Timeline</h2>
        <label class="row"><span>Rings</span>
          <select v-model="showRings"><option value="hidden">Hidden</option><option value="shown">Shown</option></select>
        </label>
        <ol>
          <li v-for="(moment, index) in moments" :key="index" :class="[moment.kind, { future: moment.tick > cursor }]">
            <button type="button" class="link" @click="seek(moment.tick - SECOND / 2)">{{ time(moment.tick) }} s</button> {{ moment.text }}
          </li>
        </ol>
        <div class="levers">
          <button type="button" class="small" @click="copyTake">Copy take</button>
          <button type="button" class="small" @click="loadTake">Load a take</button>
        </div>
      </section>
    </div>
  </div>
</template>
