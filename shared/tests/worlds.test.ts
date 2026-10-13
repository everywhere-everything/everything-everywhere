import test from 'node:test';
import assert from 'node:assert/strict';
import { BUILT_IN_WORLDS, MIN_CONTRAST, WORD_SLOTS, checkWorld, contrast, gameTitle } from '../worlds.ts';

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
    id: 'fog', name: 'Fog Land', by: 'builder', emblem: 'not a picture', type: 'comic-sans', shape: 'star',
    palette: { paper: '#777777', ink: '#787878', accent: 'red', sky: '#777777' },
    words: { cockpit: { title: 'Fog Boat', rings: '' }, chess: { title: 'Chess' } },
    places: [{ place: 'Sofa', as: 'The Harbour' }, { place: 'Hall' }],
  };

  const world = checkWorld(raw);

  assert.equal(world?.palette.paper, BUILT_IN_WORLDS[0].palette.paper);
  assert.equal(world?.palette.ink, BUILT_IN_WORLDS[0].palette.ink);
  assert.equal(world?.palette.accent, BUILT_IN_WORLDS[0].palette.accent);
  assert.equal(world?.emblem, BUILT_IN_WORLDS[0].emblem);
  assert.equal(world?.type, BUILT_IN_WORLDS[0].type);
  assert.equal(world?.words.cockpit.title, 'Fog Boat');
  assert.equal(world?.words.cockpit.rings, WORD_SLOTS.cockpit.rings);
  assert.equal('chess' in (world?.words ?? {}), false);
  assert.deepEqual(world?.places, [{ place: 'Sofa', as: 'The Harbour' }]);
  assert.equal(world?.by, 'builder');
});

test('worlds without a name or a clean id are refused', () => {
  assert.equal(checkWorld({ id: 'Bad Id', name: 'X' }), undefined);
  assert.equal(checkWorld({ id: 'ok', name: '  ' }), undefined);
});

test('games go by their names in the world, or the usual names without one', () => {
  assert.equal(gameTitle(BUILT_IN_WORLDS[1], 'cockpit'), 'Balloon');
  assert.equal(gameTitle(undefined, 'cockpit'), 'Cockpit');
});
