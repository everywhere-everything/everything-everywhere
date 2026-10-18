import test from 'node:test';
import assert from 'node:assert/strict';
import { accepts, bindCockpit, cockpitKit } from '../binding.ts';

const kindsFor = (bound: ReturnType<typeof bindCockpit>) => Object.fromEntries(bound.map(item => [`${item.role}.${item.capability}`, item.kind]));

test('the full kit: a DualSense to fly, the Pico panel and a phone to repair', () => {
  const bound = bindCockpit(undefined, { tv: 1, pi: 1, dualsense: 1, phone: 2, 'pico-panel': 1, parent: 1 });

  assert.deepEqual(kindsFor(bound), {
    'pilot.steer2d': 'dualsense', 'pilot.haptic': 'dualsense', 'pilot.private-screen': 'phone',
    'repairer.pick-colour': 'pico-panel', 'repairer.dial': 'phone', 'repairer.sense-colour': 'phone', 'repairer.sense-object': 'phone',
  });
});

test('two controllers and a Stream Deck: the second controller becomes the repair kit', () => {
  const bound = bindCockpit(undefined, { tv: 1, pi: 1, dualsense: 2, 'stream-deck': 1, parent: 1 });

  assert.deepEqual(kindsFor(bound), {
    'pilot.steer2d': 'dualsense', 'pilot.haptic': 'dualsense', 'pilot.private-screen': 'tv',
    'repairer.pick-colour': 'dualsense', 'repairer.dial': 'dualsense', 'repairer.sense-colour': 'dualsense', 'repairer.sense-object': 'parent',
  });
});

test('one controller and a Stream Deck: the deck becomes the colour panel', () => {
  const bound = bindCockpit(undefined, { tv: 1, pi: 1, dualsense: 1, 'stream-deck': 1, parent: 1 });

  assert.equal(kindsFor(bound)['repairer.pick-colour'], 'stream-deck');
  assert.equal(kindsFor(bound)['repairer.sense-colour'], 'parent');
});

test('the smallest kit: a declared keyboard shared by both, and the parent for the camera', () => {
  const inventory = { items: [{ kind: 'keyboard' as const, count: 1, note: '' }], places: [] };

  const bound = bindCockpit(inventory, { tv: 1, pi: 1, parent: 1 });

  assert.deepEqual(kindsFor(bound), {
    'pilot.steer2d': 'keyboard', 'pilot.haptic': null, 'pilot.private-screen': 'tv',
    'repairer.pick-colour': 'keyboard', 'repairer.dial': 'keyboard', 'repairer.sense-colour': 'parent', 'repairer.sense-object': 'parent',
  });
});

test('a plan without worn parts needs no camera, so nobody has to stand in for one', () => {
  const inventory = { items: [{ kind: 'keyboard' as const, count: 1, note: '' }], places: [] };

  const bound = bindCockpit(inventory, { tv: 1, pi: 1, parent: 1 }, ['loose', 'pressure']);

  assert.equal(bound.some(item => item.capability === 'sense-colour' || item.capability === 'sense-object'), false);
});

test('each repair has one device: the panel tightens, a music keyboard sets the pressure, the phone sees', () => {
  const bound = bindCockpit(undefined, { tv: 1, pi: 1, dualsense: 1, phone: 2, 'pico-panel': 1, 'stream-deck': 1, 'music-keyboard': 1, parent: 1 });

  const kit = cockpitKit(bound);

  assert.deepEqual(kit, { tighten: 'pico-panel', dial: 'music-keyboard', part: 'phone', object: 'phone' });
});

test('only the cast device is accepted, while the parent can always step in', () => {
  const kit = { tighten: 'pico-panel' as const, dial: 'phone' as const, part: 'phone' as const, object: null };

  assert.equal(accepts(kit, 'tighten', 'pico-panel'), true);
  assert.equal(accepts(kit, 'tighten', 'phone'), false);
  assert.equal(accepts(kit, 'tighten', 'stream-deck'), false);
  assert.equal(accepts(kit, 'tighten', 'keyboard'), false);
  assert.equal(accepts(kit, 'dial', 'parent'), true);
});

test('the keyboard on the TV covers a repair nothing was cast for', () => {
  const kit = { tighten: null, dial: null, part: 'parent' as const, object: 'parent' as const };

  assert.equal(accepts(kit, 'tighten', 'keyboard'), true);
  assert.equal(accepts(kit, 'part', 'keyboard'), false);
});

test('the pilot\'s wish for a shake never takes the panel the repairer needs to tighten', () => {
  const bound = bindCockpit(undefined, { pi: 1, 'pico-panel': 1, parent: 1 });

  const kit = cockpitKit(bound);

  assert.equal(kit.tighten, 'pico-panel');
});
