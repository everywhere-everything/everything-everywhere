import test from 'node:test';
import assert from 'node:assert/strict';
import { bindCockpit } from '../binding.ts';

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
