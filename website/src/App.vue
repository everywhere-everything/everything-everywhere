<script setup lang="ts">
import { computed, ref } from 'vue';
import MotifSky from '#shared/MotifSky.vue';
import { BUILT_IN_WORLDS, paintPage, type World } from '#shared/worlds.ts';
import { MANIFESTS, type Capability, type DeviceKind } from '#shared/capabilities.ts';
import { GAME_TITLES } from '#shared/protocol.ts';
import architecture from '../../docs/assets/architecture.svg?raw';

// The page wears the platform's own built-in worlds, the way every screen in the house does.
// The chosen world is kept in the address (#mossbeard-wood), so a link opens in it.
const world = ref<World>(BUILT_IN_WORLDS.find(item => `#${item.id}` === location.hash) ?? BUILT_IN_WORLDS[0]);
function visit(next: World) {
  world.value = next;
  paintPage(next);
  history.replaceState(null, '', `#${next.id}`);
}
paintPage(world.value);

const DOES: Partial<Record<Capability, string>> = {
  'steer2d': 'steer', 'press': 'press', 'pick-colour': 'pick a colour', 'dial': 'turn a dial', 'sense-colour': 'see a colour',
  'private-screen': 'keep a secret', 'haptic': 'rumble', 'light': 'light up', 'speak': 'talk', 'listen': 'listen', 'music': 'play music',
  'sense-object': 'recognise a thing', 'print': 'print', 'scan': 'scan a drawing',
};
// What the house might have, beyond the two things every Machine Room needs.
// The printer has a section of its own below.
const SHOWN: DeviceKind[] = ['dualsense', 'phone', 'stream-deck', 'pico-panel', 'music-keyboard', 'scanner', 'gamepad', 'keyboard', 'wiim'];
const devices = SHOWN.map(kind => ({
  kind, name: MANIFESTS[kind].name,
  does: [...new Set(MANIFESTS[kind].offers.flatMap(offer => DOES[offer.capability] ?? []))],
}));

// "the space station", "the far harbour", but "Paint Palace" on its own.
const the = (word: string) => (/^[A-Z]/.test(word) ? word : `the ${word.replace(/^the /i, '')}`);
const games = computed(() => {
  const { cockpit, firefly, platformer } = world.value.words;
  return [
    { title: GAME_TITLES.cockpit, text: `One player flies ${the(cockpit.craft)} through ${the(cockpit.rings)} to ${the(cockpit.station)}. The other repairs the engine from the back of the room, out of sight of the screen, and sometimes has to show a phone's camera an everyday object to fix it. The flight lasts two minutes and the score is the rings gathered. They have to talk to get there.` },
    { title: GAME_TITLES.firefly, text: `Swing the controllers like nets to catch ${firefly.critters} in a shared ${firefly.jar.replace(/^the /i, '')}, while rain, a sleepy owl and colour challenges make it harder.` },
    { title: GAME_TITLES.platformer, text: `Run and jump with characters the children drew themselves, collect ${platformer.gems} and reach ${the(platformer.flag)} together.` },
    { title: GAME_TITLES['music-box'], text: 'A song the room plays together. Switch the band on one by one, show the phone something red, yellow, green or blue to change the song, and line up cups and bananas in front of its camera to play them as a beat: cup, cup, banana.' },
  ];
});

const KEEPERS = [
  { name: 'The storyteller', text: 'Runs one long story across the games while they are played, speaks on the TV and pulls the game\'s levers when the story needs it.' },
  { name: 'The game designer', text: 'Looks at what the family has tonight, who is playing and how long there is, and proposes a game to fit.' },
  { name: 'The world builder', text: 'Turns what the children imagine into a world: its colours, its creatures, and what everything is called there.' },
  { name: 'The art director', text: 'Sets the light and weather on the screen and picks the music for the moment.' },
];
</script>

<template>
  <header class="hero">
    <MotifSky :motif="world.motif" :ink="world.palette.ink" :accent="world.palette.accent" />
    <div class="wrap">
      <p class="name">Machine Room</p>
      <h1><span>Play with</span> <span>everything</span> <span>everywhere</span> <span>all at once</span></h1>
      <p class="lede">A family game room made of a Raspberry Pi, the TV and whatever else is in the house. The children imagine the world; the room becomes the game.</p>
      <div class="worlds" role="group" aria-label="Choose a world">
        <span>Step into</span>
        <button v-for="item in BUILT_IN_WORLDS" :key="item.id" type="button" :aria-pressed="world.id === item.id" @click="visit(item)">{{ item.name }}</button>
      </div>
      <p class="world-lore">{{ world.lore }}</p>
    </div>
  </header>

  <main class="wrap">
    <section>
      <h2><span>Everything</span> Anything in the house can play.</h2>
      <p>A game never asks for a particular controller. It asks for what a player has to do: steer, pick a colour, turn a dial, see something real. Every device says what it can offer, and the Machine Room casts the players with what is there tonight. Only a Raspberry Pi and a TV are required; a parent at a laptop can stand in where something is missing.</p>
      <ul class="devices">
        <li v-for="device in devices" :key="device.kind">
          <strong>{{ device.name }}</strong>
          <span>{{ device.does.join(' · ') }}</span>
        </li>
      </ul>
    </section>

    <section class="paper-callout" aria-labelledby="paper-heading">
      <div class="paper-text">
        <h2 id="paper-heading"><span>On paper</span> The printer is a game device too.</h2>
        <p>The Pi prints on the family's own printer, over the home Wi-Fi, with no drivers to install. Paper is something the children can hold, fold, hide and draw on, and it plays in the games.</p>
        <ul>
          <li><strong>Cards with codes</strong> for the camera to find: hidden around the house, they hold virtual things only the TV can see.</li>
          <li><strong>Sheets to draw on</strong>, with marks in the corners, so a drawn character or level can be scanned straight back in.</li>
          <li><strong>Song sheets</strong> for the Music Box: colour in a box and that beat plays.</li>
        </ul>
        <p class="note">Printing and scanning work today; the cards and sheets are next. Scans stay on the Pi.</p>
      </div>
      <svg class="paper-visual" viewBox="0 0 360 280" role="img" aria-label="A printer printing a sheet with a child's drawing and corner marks, beside a card with a code and a song sheet with coloured dots.">
        <rect class="sheet" x="96" y="18" width="168" height="70" rx="3" />
        <!-- The printed page sits behind the printer, so it slides out from under it. -->
        <g class="printed">
          <rect class="sheet" x="104" y="146" width="152" height="124" rx="3" />
          <g class="mark"><rect x="112" y="154" width="14" height="14" /><rect class="hole" x="115" y="157" width="8" height="8" /><rect x="117.5" y="159.5" width="3" height="3" /></g>
          <g class="mark"><rect x="234" y="154" width="14" height="14" /><rect class="hole" x="237" y="157" width="8" height="8" /><rect x="239.5" y="159.5" width="3" height="3" /></g>
          <g class="mark"><rect x="112" y="248" width="14" height="14" /><rect class="hole" x="115" y="251" width="8" height="8" /><rect x="117.5" y="253.5" width="3" height="3" /></g>
          <g class="mark"><rect x="234" y="248" width="14" height="14" /><rect class="hole" x="237" y="251" width="8" height="8" /><rect x="239.5" y="253.5" width="3" height="3" /></g>
          <path class="drawing" d="M152 236 C140 214 150 186 178 184 C206 182 216 208 206 234 Z" />
          <circle class="eye" cx="170" cy="206" r="4" /><circle class="eye" cx="190" cy="206" r="4" />
          <path class="smile" d="M168 220 Q180 230 192 220" />
          <path class="drawing-line" d="M156 236 L148 252 M200 236 L210 252" />
        </g>
        <rect class="body" x="36" y="62" width="288" height="104" rx="22" />
        <rect class="slot" x="86" y="140" width="188" height="10" rx="5" />
        <circle class="light" cx="290" cy="94" r="8" />
        <rect class="button" x="252" y="88" width="22" height="12" rx="6" />
        <g class="card" transform="rotate(10 312 214)">
          <rect class="sheet" x="282" y="178" width="62" height="78" rx="6" />
          <rect class="code" x="291" y="188" width="44" height="44" />
          <rect class="sheet-fill" x="297" y="194" width="10" height="10" /><rect class="sheet-fill" x="317" y="194" width="12" height="6" />
          <rect class="sheet-fill" x="303" y="210" width="8" height="14" /><rect class="sheet-fill" x="319" y="214" width="10" height="10" />
          <ellipse class="egg" cx="313" cy="244" rx="7" ry="9" />
        </g>
        <g class="card" transform="rotate(-9 50 220)">
          <rect class="sheet" x="16" y="182" width="70" height="80" rx="6" />
          <g class="grid">
            <circle class="red" cx="30" cy="198" r="5" /><circle class="off" cx="44" cy="198" r="5" /><circle class="red" cx="58" cy="198" r="5" /><circle class="off" cx="72" cy="198" r="5" />
            <circle class="off" cx="30" cy="214" r="5" /><circle class="yellow" cx="44" cy="214" r="5" /><circle class="off" cx="58" cy="214" r="5" /><circle class="yellow" cx="72" cy="214" r="5" />
            <circle class="green" cx="30" cy="230" r="5" /><circle class="green" cx="44" cy="230" r="5" /><circle class="off" cx="58" cy="230" r="5" /><circle class="off" cx="72" cy="230" r="5" />
            <circle class="off" cx="30" cy="246" r="5" /><circle class="off" cx="44" cy="246" r="5" /><circle class="blue" cx="58" cy="246" r="5" /><circle class="off" cx="72" cy="246" r="5" />
          </g>
        </g>
      </svg>
    </section>

    <section>
      <h2><span>Everywhere</span> The room is the board.</h2>
      <p>The TV shows the game, but the play happens all around the room. The sofa becomes the bridge and the hallway the engine room. The repairer works behind the sofa, out of sight of the screen, and the pilot has to talk them through it. A phone's camera recognises a real cup held up as a new engine part, and the picture never leaves the phone. A button panel on a battery pack goes wherever the story needs it.</p>
      <p>Every round starts with a wake-up: a spark in the world's colour travels through the TV, the controllers, the phones, the button panels and the speaker. It doubles as a check that everything in the room is awake, and the children never have to wait for it.</p>
    </section>

    <section>
      <h2><span>All at once</span> One world, every game.</h2>
      <p>The family keeps a shelf of worlds. Every game takes place in the active one, and every screen in the house wears it, down to what things are called. The players' screens speak English or Dutch, as the family chooses. Here are the games in {{ world.name }}:</p>
      <ul class="games">
        <li v-for="game in games" :key="game.title">
          <h3>{{ game.title }}</h3>
          <p>{{ game.text }}</p>
        </li>
      </ul>
    </section>

    <section>
      <h2><span>Behind the curtain</span> The gamekeeper is a few agents working together.</h2>
      <p>Children meet worlds and characters, not a chatbot. The parent talks to the gamekeeper from the director on a laptop; behind it, a few agents do the work.</p>
      <ul class="keepers">
        <li v-for="keeper in KEEPERS" :key="keeper.name"><strong>{{ keeper.name }}</strong> {{ keeper.text }}</li>
      </ul>
      <p>The gamekeeper proposes; validated game rules decide. No code written by a model ever runs during play, a daily budget caps what it spends, and the children's names, drawings and voices never leave the house.</p>
    </section>

    <section>
      <h2><span>Tech</span> A Raspberry Pi in the middle of the room.</h2>
      <p>A parent's laptop fetches Machine Room from GitHub, installs it on the Pi and directs play from a browser. The Pi does the rest, and only the Pi and the TV are needed. Fixes and new devices go back to GitHub as pull requests.</p>
      <figure class="architecture">
        <div class="architecture-scroll" v-html="architecture"></div>
        <figcaption>Dashed: optional. The cloud services never receive names, voices or pictures.</figcaption>
      </figure>
    </section>

    <section>
      <h2><span>Made at home</span> A family project, in progress.</h2>
      <ul class="principles">
        <li><strong>Real room first.</strong> The screen enhances play between people, it does not replace it.</li>
        <li><strong>Creative freedom over polish.</strong> Odd inventions get rules of their own.</li>
        <li><strong>Private by default.</strong> What the family makes stays with the family.</li>
        <li><strong>Original by rule.</strong> No borrowed characters, worlds or artwork; public-domain material only when vetted and credited.</li>
      </ul>
      <p>Machine Room is being built in the open for one family first, on a Raspberry Pi 5. It is not ready for other homes yet.</p>
    </section>
  </main>

  <footer class="wrap">
    <p>Machine Room · Play with everything everywhere all at once</p>
  </footer>
</template>
