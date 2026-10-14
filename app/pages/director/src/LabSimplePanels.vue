<script setup lang="ts">
import LabFeedback from './LabFeedback.vue';
import { ref } from 'vue';
import { FETCH_OBJECTS, GAMES, GAME_TITLES, LIGHTS, PART_COLOURS, TIMES_OF_DAY, WEATHERS } from '#shared/protocol.ts';
import type { Command, Look, Session, Status } from '#shared/protocol.ts';
import { PAGE_LAYOUTS, PICO_PATTERNS, SCREEN_TESTS, type Lab, type PageLayout } from '#shared/lab.ts';
import { noteName } from '#shared/midi-profile.ts';
import { roomOf } from '#shared/i18n.ts';
import { drawPage, printPage } from './paper-page.ts';

// The Dev lab page's controls for each experiment that needs only a few: one section shows, the open experiment's.
const props = defineProps<{ lab: Lab; session: Session; status: Status | undefined; disabled: boolean }>();
const emit = defineEmits<{ send: [command: Command] }>();
const send = (command: Command) => emit('send', command);

const SCREEN_WORDS = { edges: 'Edges and safe area', colours: 'Colour bars', worlds: 'Every world', motion: 'Motion' } as const;
const PATTERN_WORDS = { off: 'off', solid: 'steady', blink: 'blinking', chase: 'chasing' } as const;
const PAGE_WORDS: Record<PageLayout, string> = { test: 'Test page', drawing: 'Drawing sheet', cards: 'Cards to cut out' };

const setLook = (change: Partial<Look>) => send({ type: 'lab-visual', visual: { ...props.lab.visual, look: { ...props.lab.visual.look, ...change } } });
const title = ref('');

// Middle C and the octave around it, for a keyboard with its own sound.
const NOTES = [60, 62, 64, 65, 67, 69, 71, 72];

const printed = ref('');
const printing = ref(false);
async function print() {
  printing.value = true;
  printed.value = '';
  try { printed.value = await printPage(drawPage(props.lab.page, props.session.world, roomOf(props.session.people, 'en')), `${roomOf(props.session.people, 'en')} ${PAGE_WORDS[props.lab.page]}`); } catch { printed.value = 'The Pi could not be reached.'; }
  printing.value = false;
}
</script>

<template>
  <section class="panel" aria-labelledby="lab-controls-heading">
    <h2 id="lab-controls-heading">Controls</h2>

    <template v-if="lab.experiment === 'screen'">
      <fieldset class="choices" :disabled="disabled">
        <legend>Test on the TV</legend>
        <label v-for="test in SCREEN_TESTS" :key="test">
          <input type="radio" name="screen" :checked="lab.screen === test" @change="send({ type: 'lab-screen', test })"> {{ SCREEN_WORDS[test] }}
        </label>
      </fieldset>
    </template>

    <template v-else-if="lab.experiment === 'visuals'">
      <fieldset class="choices" :disabled="disabled">
        <legend>Scene</legend>
        <label v-for="game in GAMES" :key="game">
          <input type="radio" name="scene" :checked="lab.visual.scene === game" @change="send({ type: 'lab-visual', visual: { ...lab.visual, scene: game } })"> {{ GAME_TITLES[game] }}
        </label>
      </fieldset>
      <fieldset class="choices" :disabled="disabled">
        <legend>Time of day</legend>
        <label v-for="item in TIMES_OF_DAY" :key="item"><input type="radio" name="time" :checked="lab.visual.look.timeOfDay === item" @change="setLook({ timeOfDay: item })"> {{ item }}</label>
      </fieldset>
      <fieldset class="choices" :disabled="disabled">
        <legend>Weather</legend>
        <label v-for="item in WEATHERS" :key="item"><input type="radio" name="weather" :checked="lab.visual.look.weather === item" @change="setLook({ weather: item })"> {{ item }}</label>
      </fieldset>
      <fieldset class="choices" :disabled="disabled">
        <legend>Light</legend>
        <label v-for="item in LIGHTS" :key="item"><input type="radio" name="light" :checked="lab.visual.look.light === item" @change="setLook({ light: item })"> {{ item }}</label>
      </fieldset>
      <form class="assign" @submit.prevent="setLook({ title: title.trim() || null })">
        <span>Title card</span>
        <input v-model="title" class="sentence" maxlength="60" :disabled="disabled">
        <button type="submit" :disabled="disabled">Show</button>
      </form>
      <p class="hint">Only the lab's scene changes; the family's look stays as it is.</p>
    </template>

    <template v-else-if="lab.experiment === 'listening'">
      <div class="levers"><button type="button" :disabled="disabled" @click="send({ type: 'lab-listen' })">Listen for five seconds</button></div>
      <p class="hint">Or hold a controller's mute button, or V on a keyboard at the TV, and speak. What is heard shows on the TV and is not kept.</p>
    </template>

    <template v-else-if="lab.experiment === 'keyboard-mouse'">
      <p class="hint">Plug a keyboard or mouse into the Pi and use it: every key, click, movement and scroll shows on the TV, with the keys the games use marked.</p>
    </template>

    <template v-else-if="lab.experiment === 'phone'">
      <div class="levers"><button type="button" :disabled="disabled" @click="send({ type: 'lab-phone-buzz' })">Vibrate the phones</button></div>
      <p class="hint">Phones show the lab while this experiment is open: tilt, touch, the camera's colour and objects, and the delay to the Pi. iPhones do not vibrate from a web page.</p>
    </template>

    <template v-else-if="lab.experiment === 'live-picture'">
      <div class="levers"><button type="button" :disabled="disabled" @click="send({ type: 'lab-picture-delay' })">Time the delay</button></div>
      <p class="hint">On a phone, press "Send my camera to the TV". The picture goes straight from the phone to the TV over the home Wi-Fi; the Pi only introduces them, and nothing is recorded or kept. To time the delay, point the phone at the flashing square on the TV so it fills the picture.</p>
    </template>

    <template v-else-if="lab.experiment === 'pico-panel'">
      <fieldset class="choices" :disabled="disabled">
        <legend>Light strip</legend>
        <label v-for="pattern in PICO_PATTERNS" :key="pattern">
          <input type="radio" name="pico" :checked="lab.pico.pattern === pattern" @change="send({ type: 'lab-pico', colour: lab.pico.colour, pattern })"> {{ PATTERN_WORDS[pattern] }}
        </label>
        <label><input type="color" :value="lab.pico.colour" @change="send({ type: 'lab-pico', colour: ($event.target as HTMLInputElement).value, pattern: lab.pico.pattern })"> {{ lab.pico.colour }}</label>
      </fieldset>
      <div class="levers"><button type="button" :disabled="disabled" @click="send({ type: 'lab-pico-buzz' })">Buzz</button></div>
      <p class="hint">Presses show on the TV and repair nothing. The panel needs its new firmware copied to it for the lab's lights and buzz.</p>
    </template>

    <template v-else-if="lab.experiment === 'music-keyboard'">
      <p class="hint">{{ status?.midi ? `${status.midi.name}: ${status.midi.output === 'present' ? 'takes notes back' : 'takes no notes back'}` : 'No music keyboard plugged into the Pi.' }}</p>
      <div class="levers">
        <button v-for="note in NOTES" :key="note" type="button" :disabled="disabled || status?.midi?.output !== 'present'" @click="send({ type: 'lab-midi-note', note })">{{ noteName(note) }}</button>
        <button type="button" :disabled="disabled || status?.midi?.output !== 'present'" @click="send({ type: 'lab-midi-chime' })">Chime</button>
      </div>
      <p class="hint">Notes sound only on a keyboard with its own sound. Teach the keyboard its keys and knobs on the setup page.</p>
    </template>

    <template v-else-if="lab.experiment === 'speaker'">
      <div class="levers">
        <button type="button" :disabled="disabled" @click="send({ type: 'music-resume' })">Play</button>
        <button type="button" :disabled="disabled" @click="send({ type: 'music-pause' })">Pause</button>
        <button type="button" :disabled="disabled" @click="send({ type: 'lab-speaker-time' })">Time the speaker</button>
      </div>
      <label class="volume">Volume <input type="range" min="0" max="100" :value="status?.music.volume ?? 50" :disabled="disabled" @change="send({ type: 'music-volume', percent: Number(($event.target as HTMLInputElement).value) })"></label>
      <p class="hint">The timing is Spotify's: how long until it answers, and until it says the speaker plays. The speaker may take a moment longer to be heard.</p>
    </template>

    <template v-else-if="lab.experiment === 'webcam'">
      <fieldset class="choices" :disabled="disabled">
        <legend>Webcam on the TV</legend>
        <label><input type="radio" name="webcam" :checked="lab.webcam === 'on'" @change="send({ type: 'lab-webcam', state: 'on' })"> on</label>
        <label><input type="radio" name="webcam" :checked="lab.webcam === 'off'" @change="send({ type: 'lab-webcam', state: 'off' })"> off</label>
      </fieldset>
      <p class="hint">The picture stays on the TV: it is never recorded, kept or sent. It turns off when the lab moves on.</p>
    </template>

    <template v-else-if="lab.experiment === 'printer'">
      <fieldset class="choices" :disabled="disabled">
        <legend>Page on the TV</legend>
        <label v-for="layout in PAGE_LAYOUTS" :key="layout">
          <input type="radio" name="page" :checked="lab.page === layout" @change="send({ type: 'lab-page', layout })"> {{ PAGE_WORDS[layout] }}
        </label>
      </fieldset>
      <div class="levers">
        <button type="button" :disabled="disabled || printing || !status?.paper.printer" @click="print">{{ printing ? 'Printing…' : 'Print it' }}</button>
      </div>
      <p v-if="printed" class="hint" role="status">{{ printed }}</p>
      <p class="hint">{{ status?.paper.printer ? `Prints on ${status.paper.printer.name}.` : 'Choose the printer on the setup page.' }}</p>
    </template>

    <template v-else-if="lab.experiment === 'scanner'">
      <div class="levers">
        <button type="button" :disabled="disabled || !status?.paper.scanner || status.paper.scan === 'scanning'" @click="send({ type: 'paper-scan' })">{{ status?.paper.scan === 'scanning' ? 'Scanning…' : 'Scan a page' }}</button>
        <button type="button" :disabled="disabled || status?.paper.scan !== 'ready'" @click="send({ type: 'paper-scan-keep' })">Keep the scan</button>
        <button type="button" :disabled="disabled || status?.paper.scan !== 'ready'" @click="send({ type: 'paper-scan-discard' })">Throw it away</button>
      </div>
      <p class="hint">{{ status?.paper.scanner ? `Scans on ${status.paper.scanner.name}. A kept scan joins the family's art.` : 'Choose the scanner on the setup page.' }}</p>
    </template>

    <template v-else-if="lab.experiment === 'parent'">
      <fieldset class="choices" :disabled="disabled">
        <legend>Ask the room to show a colour</legend>
        <button v-for="colour in PART_COLOURS" :key="colour" type="button" @click="send({ type: 'lab-parent-ask', ask: { kind: 'colour', colour } })">{{ colour }}</button>
      </fieldset>
      <label class="assign">
        <span>Or an object</span>
        <select class="sentence" :disabled="disabled" @change="send({ type: 'lab-parent-ask', ask: { kind: 'object', object: ($event.target as HTMLSelectElement).value as typeof FETCH_OBJECTS[number] } })">
          <option value="" disabled selected>Choose…</option>
          <option v-for="object in FETCH_OBJECTS" :key="object" :value="object">{{ object.replace('-', ' ') }}</option>
        </select>
      </label>
      <template v-if="lab.ask">
        <p>Asked: {{ lab.ask.kind === 'colour' ? lab.ask.colour : lab.ask.object.replace('-', ' ') }} · {{ lab.ask.answer === 'waiting' ? 'waiting for you' : `you said ${lab.ask.answer}` }}</p>
        <div class="levers">
          <button type="button" :disabled="disabled || lab.ask.answer !== 'waiting'" @click="send({ type: 'lab-parent-answer', answer: 'yes' })">That is right</button>
          <button type="button" :disabled="disabled || lab.ask.answer !== 'waiting'" @click="send({ type: 'lab-parent-answer', answer: 'no' })">Not quite</button>
        </div>
      </template>
      <p class="hint">As in a game without a camera: the TV asks, the children show it, and you confirm. The TV shows how long it took.</p>
    </template>
    <LabFeedback />
  </section>
</template>
