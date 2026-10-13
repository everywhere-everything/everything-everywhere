import test from 'node:test';
import assert from 'node:assert/strict';
import { BUILT_IN_WORLDS, MIN_CONTRAST, WORD_SLOTS, checkWorld, contrast, gameTitle, localised } from '../worlds.ts';

test('every built-in world passes its own check unchanged and is readable', () => {
  const checked = BUILT_IN_WORLDS.map(world => checkWorld(world));

  assert.deepEqual(checked, BUILT_IN_WORLDS);
  for (const { palette } of BUILT_IN_WORLDS) {
    assert.ok(contrast(palette.paper, palette.ink) >= MIN_CONTRAST);
    assert.ok(contrast(palette.paper, palette.accent) >= MIN_CONTRAST);
    assert.ok(contrast(palette.sky, palette.ink) >= MIN_CONTRAST);
  }
});

test('an unreadable world falls back to readable colours and the usual words', () => {
  const raw = {
    id: 'fog', name: 'Fog Land', by: 'builder', motif: 'fireworks', type: 'comic-sans', shape: 'star',
    palette: { paper: '#777777', ink: '#787878', accent: 'red', sky: '#777777' },
    words: { cockpit: { craft: 'Fog Boat', rings: '' }, chess: { craft: 'Chess' } },
    places: [{ place: 'Sofa', as: 'The Harbour' }, { place: 'Hall' }],
  };

  const world = checkWorld(raw);

  assert.equal(world?.palette.paper, BUILT_IN_WORLDS[0].palette.paper);
  assert.equal(world?.palette.ink, BUILT_IN_WORLDS[0].palette.ink);
  assert.equal(world?.palette.accent, BUILT_IN_WORLDS[0].palette.accent);
  assert.equal(world?.motif, BUILT_IN_WORLDS[0].motif);
  assert.equal(world?.type, BUILT_IN_WORLDS[0].type);
  assert.equal(world?.words.cockpit.craft, 'Fog Boat');
  assert.equal(world?.words.cockpit.rings, WORD_SLOTS.cockpit.rings);
  assert.equal('chess' in (world?.words ?? {}), false);
  assert.deepEqual(world?.places, [{ place: 'Sofa', as: 'The Harbour' }]);
  assert.equal(world?.by, 'builder');
});

test('worlds without a name or a clean id are refused', () => {
  assert.equal(checkWorld({ id: 'Bad Id', name: 'X' }), undefined);
  assert.equal(checkWorld({ id: 'ok', name: '  ' }), undefined);
});

test('games keep one name in every world, in the family language', () => {
  const names = BUILT_IN_WORLDS.map(world => gameTitle(world, 'firefly'));

  assert.deepEqual(new Set(names), new Set(['Firefly Jar']));
  assert.equal(gameTitle(undefined, 'cockpit'), 'Cockpit');
  assert.equal(gameTitle(BUILT_IN_WORLDS[1], 'firefly', 'nl'), 'Vuurvliegjespot');
});

test('every built-in world has its name, kind and words in Dutch, and a family in Dutch sees them', () => {
  for (const world of BUILT_IN_WORLDS) {
    const dutch = localised(world, 'nl');

    assert.ok(world.translations?.nl, world.id);
    assert.notEqual(dutch.name, world.name);
    assert.notEqual(dutch.words.cockpit.rings, world.words.cockpit.rings);
    assert.equal(localised(world, 'en').name, world.name);
  }
  assert.equal(localised(BUILT_IN_WORLDS[1], 'nl').name, 'Mosbaardbos');
});

test('a world from the builder keeps its translations, tidied, and one without a name is dropped', () => {
  const world = checkWorld({ id: 'bakery', name: 'Crumb Reef', translations: { nl: { name: 'Kruimrif', theme: 'een bakkerij', words: { cockpit: { rings: 'koraalringen' } } }, fr: { name: 'Récif' }, en: { name: '' } } });

  assert.equal(world?.translations?.nl?.name, 'Kruimrif');
  assert.equal(world?.translations?.nl?.words.cockpit.rings, 'koraalringen');
  assert.equal(world?.translations?.nl?.words.cockpit.pilot, 'Piloot');
  assert.deepEqual(Object.keys(world?.translations ?? {}), ['nl']);
});
