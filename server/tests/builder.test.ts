import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorldBuilder, BUILDER_SYSTEM } from '../src/gamekeeper/builder.ts';
import { openStore } from '../src/store.ts';
import type { JsonRequest, Provider } from '../src/gamekeeper/provider.ts';
import { BUILT_IN_WORLDS, MIN_CONTRAST, contrast } from '../../shared/worlds.ts';

function scripted(answer: unknown): Provider & { asked: JsonRequest[] } {
  const asked: JsonRequest[] = [];
  return {
    asked, state: () => 'ready', turn: async () => { throw new Error('not used'); },
    json: async request => {
      asked.push(request);
      return { value: answer, usage: [{ provider: 'claude', model: 'claude-opus-5-5', layer: 2, purpose: 'design', inputTokens: 900, outputTokens: 400, cacheReadTokens: 0, cacheWriteTokens: 0, costUsd: 0.02 }] };
    },
  };
}
const none: Provider = { state: () => 'not-set-up', turn: async () => { throw new Error('none'); }, json: async () => { throw new Error('none'); } };

function builderWith(model: Provider, store = openStore(':memory:')) {
  const builder = createWorldBuilder({
    store, providers: { claude: model, openai: none },
    places: () => [{ name: 'Behind the sofa', note: '' }], ages: () => '5 and 8', note: () => {},
  });
  return { builder, store };
}

const BAKERY = {
  name: 'Crumb Reef', theme: 'an underwater bakery town', lore: 'Fish run a bakery under the sea. Jellyfish are the lamps.',
  motif: 'bubbles', palette: { paper: '#e8f4f2', ink: '#e9f5f3', accent: '#1f6f78', sky: '#a8dcd9' }, type: 'rounded', shape: 'round',
  words: {
    cockpit: { title: 'Submarine', craft: 'submarine', pilot: 'Captain', repairer: 'Engineer', rings: 'hoops of coral', station: 'the bakery' },
    firefly: { title: 'Glow Jar', critters: 'glow fish', jar: 'jar' },
    platformer: { title: 'Reef Run', gems: 'pearls', flag: 'shell' },
  },
  places: [{ place: 'Behind the sofa', as: 'the oven cave' }, { place: 'The attic', as: 'nowhere' }],
  why: 'Calm blues for a sea, bubbles in the sky.',
};

test('a built world is checked, saved on the shelf as the builder\'s, and keeps only the real places', async () => {
  const model = scripted(BAKERY);
  const { builder, store } = builderWith(model);

  const { world, why } = await builder.build('fish that run a bakery');

  assert.equal(world.by, 'builder');
  assert.match(world.id, /^crumb-reef-/);
  assert.equal(world.words.cockpit.title, 'Submarine');
  assert.deepEqual(world.places, [{ place: 'Behind the sofa', as: 'the oven cave' }]);
  // Light ink on light paper is unreadable, so the pair falls back.
  assert.ok(contrast(world.palette.paper, world.palette.ink) >= MIN_CONTRAST);
  assert.equal(store.get('worlds')?.at(-1)?.id, world.id);
  assert.equal(why, 'Calm blues for a sea, bubbles in the sky.');
  assert.equal(model.asked[0].layer, 2);
});

test('the builder hears ages and places but never names, and can start from the active world', async () => {
  const model = scripted(BAKERY);
  const { builder } = builderWith(model);

  await builder.build('make it snow sugar', BUILT_IN_WORLDS[0]);

  assert.match(model.asked[0].prompt, /The children are 5 and 8/);
  assert.match(model.asked[0].prompt, /"Behind the sofa"/);
  assert.match(model.asked[0].prompt, /The Star Harbour/);
  assert.match(BUILDER_SYSTEM, /Never use anyone's name/);
  assert.match(BUILDER_SYSTEM, /never use characters, places, names or brands from existing/);
});

test('without a key the builder says so instead of calling a model', async () => {
  const store = openStore(':memory:');
  const builder = createWorldBuilder({ store, providers: { claude: none, openai: none }, places: () => [], ages: () => '', note: () => {} });

  await assert.rejects(builder.build('anything'), /no AI key/);
});
