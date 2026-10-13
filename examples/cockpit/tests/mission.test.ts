import test from 'node:test';
import assert from 'node:assert/strict';
import { missionText } from '../src/mission.ts';
import { setLanguage } from '../../../shared/i18n.ts';
import { createWorld, stepWorld, type Fault, type Inputs, type World } from '../src/world.ts';
import type { RepairAction } from '../../../shared/protocol.ts';

const CALM = { pilot: 'left' as const, breaks: 0, fixes: 0 };
const STILL: Inputs = { pilot: { x: 0, y: 0 }, actions: [], horn: false };

test('every kind of fault says what the repairer must do, in both languages', () => {
  const faults: Fault[] = [
    { kind: 'loose', colour: 'red', turnsLeft: 2 },
    { kind: 'worn', colour: 'yellow' },
    { kind: 'fetch', colour: 'green', object: 'teddy-bear' },
    { kind: 'pressure', colour: 'blue', target: 0.8, heldTicks: 0 },
  ];

  setLanguage('en');
  const english = faults.map(fault => missionText(fault));
  setLanguage('nl');
  const dutch = faults.map(fault => missionText(fault));

  assert.deepEqual(english, [
    'Tighten the red part: 2 to go',
    'Replace the yellow part: find something yellow',
    'Swap the green part: find a teddy bear',
    'Tune the pressure of the blue part: get the dial into the green',
  ]);
  assert.match(dutch[0], /Vastdraaien: rood, nog 2/);
  assert.match(dutch[2], /een knuffelbeer/);
  assert.notDeepEqual(english, dutch);
  assert.match(missionText(null), /./);
});

// What the phones and the panel send, played against the world the way the TV does.
function play(world: World, ...steps: RepairAction[][]): World {
  return steps.reduce((state, actions) => stepWorld(state, { ...STILL, actions }, CALM), world);
}
const broken = (fault: Fault): World => ({ ...createWorld(3), fault, faultSince: 0, malfunction: 1, nextFault: Infinity, nextAsteroid: Infinity });

test('each repair flow ends with the engine fixed and the craft calm', () => {
  const worlds = [
    play(broken({ kind: 'loose', colour: 'red', turnsLeft: 3 }), [{ kind: 'tighten', colour: 'red' }], [{ kind: 'tighten', colour: 'red' }], [{ kind: 'tighten', colour: 'red' }]),
    play(broken({ kind: 'worn', colour: 'yellow' }), [{ kind: 'part', colour: 'yellow' }]),
    play(broken({ kind: 'fetch', colour: 'green', object: 'cup' }), [{ kind: 'object', object: 'cup' }]),
    Array.from({ length: 125 }).reduce<World>(state => stepWorld(state, STILL, CALM),
      play(broken({ kind: 'pressure', colour: 'blue', target: 0.8, heldTicks: 0 }), [{ kind: 'dial', level: 0.3 }], [{ kind: 'dial', level: 0.79 }])),
  ];

  for (const world of worlds) {
    assert.equal(world.fault, null);
    assert.equal(world.malfunction, 0);
    assert.equal(world.flight, 'flying');
  }
});

test('a wrong attempt in each flow costs nothing and leaves the fault open', () => {
  const attempts: [Fault, RepairAction][] = [
    [{ kind: 'loose', colour: 'red', turnsLeft: 3 }, { kind: 'tighten', colour: 'blue' }],
    [{ kind: 'worn', colour: 'yellow' }, { kind: 'part', colour: 'red' }],
    [{ kind: 'fetch', colour: 'green', object: 'cup' }, { kind: 'object', object: 'book' }],
  ];

  for (const [fault, action] of attempts) {
    const after = play(broken(fault), [action]);

    assert.deepEqual(after.fault, fault);
    assert.equal(after.malfunction, 1);
    assert.deepEqual(after.events, [{ kind: 'no-effect' }]);
  }
});
