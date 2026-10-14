<script setup lang="ts">
import { computed, ref } from 'vue';
import MotifSky from '#shared/MotifSky.vue';
import { BUILT_IN_WORLDS, paintPage, type World } from '#shared/worlds.ts';
import { MANIFESTS, type Capability, type DeviceKind } from '#shared/capabilities.ts';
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
};
// What the house might have, beyond the two things every Machine Room needs.
const SHOWN: DeviceKind[] = ['dualsense', 'phone', 'stream-deck', 'pico-panel', 'gamepad', 'keyboard', 'wiim'];
const devices = SHOWN.map(kind => ({
  kind, name: MANIFESTS[kind].name,
  does: [...new Set(MANIFESTS[kind].offers.flatMap(offer => DOES[offer.capability] ?? []))],
}));

// "the space station", "the far harbour", but "Paint Palace" on its own.
const the = (word: string) => (/^[A-Z]/.test(word) ? word : `the ${word.replace(/^the /i, '')}`);
const games = computed(() => {
  const { cockpit, firefly, platformer } = world.value.words;
  return [
    { title: cockpit.title, text: `One player flies ${the(cockpit.craft)} through ${the(cockpit.rings)} to ${the(cockpit.station)}. The other repairs the engine from the back of the room, out of sight of the screen, and sometimes has to show a phone's camera an everyday object to fix it. The flight lasts two minutes and the score is the rings gathered. They have to talk to get there.` },
    { title: firefly.title, text: `Swing the controllers like nets to catch ${firefly.critters} in a shared ${firefly.jar.replace(/^the /i, '')}, while rain, a sleepy owl and colour challenges make it harder.` },
    { title: platformer.title, text: `Run and jump with characters the children drew themselves, collect ${platformer.gems} and reach ${the(platformer.flag)} together.` },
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
