import test from 'node:test';
import assert from 'node:assert/strict';
import { missionStep, missionText, useLine } from '../tv/src/mission.ts';
import { PHRASES } from '#shared/phrases.ts';
import { setLanguage } from '#shared/i18n.ts';
import { createWorld, stepWorld, type Fault, type Inputs, type World } from '../tv/src/world.ts';
import type { CockpitKit, RepairAction } from '#shared/protocol.ts';

const CALM = { pilot: 'left' as const, breaks: 0, fixes: 0 };
const STILL: Inputs = { pilot: { x: 0, y: 0 }, actions: [], horn: false };

test('every kind of fault says what the repairer must do, in both languages', () => {
  const faults: Fault[] = [
    { kind: 'loose', colour: 'red', code: [3, 1, 4, 4, 2], entered: 0 },
    { kind: 'worn', colour: 'yellow', hunt: 'yellow' },
    { kind: 'fetch', colour: 'green', object: 'teddy-bear' },
    { kind: 'pressure', colour: 'blue', target: 0.8, heldTicks: 0 },
  ];

  setLanguage('en');
  const english = faults.map(fault => missionText(fault));
  setLanguage('nl');
  const dutch = faults.map(fault => missionText(fault));

  assert.deepEqual(english, [
    'The red part: enter its code',
    'Replace the yellow part: find something yellow',
    'Swap the green part: find a teddy bear',
    'Tune the pressure of the blue part: get the dial into the green',
  ]);
  assert.equal(dutch[0], 'Onderdeel rood: voer de code in');
  assert.match(dutch[2], /een knuffelbeer/);
  assert.notDeepEqual(english, dutch);
  assert.match(missionText(null), /./);
});

const kitWith = (changes: Partial<CockpitKit>): CockpitKit => ({ tighten: 'phone', dial: 'phone', part: 'phone', object: 'phone', ...changes });

test('the next step names the repairer and the one device cast for the job', () => {
  const kit = kitWith({ tighten: 'pico-panel', dial: 'music-keyboard' });
  const faults: Fault[] = [
    { kind: 'loose', colour: 'red', code: [3, 1, 4, 4, 2], entered: 0 },
    { kind: 'worn', colour: 'yellow', hunt: 'yellow' },
    { kind: 'fetch', colour: 'green', object: 'cup' },
    { kind: 'pressure', colour: 'blue', target: 0.8, heldTicks: 0 },
  ];

  setLanguage('en');
  const steps = faults.map(fault => missionStep(fault, kit, 'Engineer'));

  assert.deepEqual(steps, [
    'Engineer: press the code on the button panel: 1 red, 2 yellow, 3 green, 4 blue',
    'Engineer: show the phone something yellow',
    'Engineer: show the phone a cup',
    'Engineer: turn the dial on the music keyboard until the needle is in the green',
  ]);
});

test('the next step points to the parent, or says nothing here can do it', () => {
  const kit = kitWith({ part: 'parent', object: null });

  setLanguage('nl');
  const parent = missionStep({ kind: 'worn', colour: 'red', hunt: 'red' }, kit, 'Monteur');
  const nobody = missionStep({ kind: 'fetch', colour: 'red', object: 'cup' }, kit, 'Monteur');
  const calm = missionStep(null, kit, 'Monteur');
  const standalone = missionStep({ kind: 'worn', colour: 'red', hunt: 'red' }, undefined, 'Monteur');

  assert.equal(parent, 'Een ouder doet dit vanuit de regie');
  assert.match(nobody ?? '', /Vraag een ouder/);
  assert.equal(calm, null);
  assert.equal(standalone, null);
});

// What the phones and the panel send, played against the world the way the TV does.
function play(world: World, ...steps: RepairAction[][]): World {
  return steps.reduce((state, actions) => stepWorld(state, { ...STILL, actions }, CALM), world);
}
const broken = (fault: Fault): World => ({ ...createWorld(3), fault, faultSince: 0, malfunction: 1, nextFault: Infinity, nextAsteroid: Infinity });

test('each repair flow ends with the engine fixed and the craft calm', () => {
  const worlds = [
    play(broken({ kind: 'loose', colour: 'red', code: [1, 2, 3, 4, 1], entered: 0 }), ...(['red', 'yellow', 'green', 'blue', 'red'] as const).map(colour => [{ kind: 'tighten' as const, colour }])),
    play(broken({ kind: 'worn', colour: 'yellow', hunt: 'yellow' }), [{ kind: 'part', colour: 'yellow' }]),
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
    [{ kind: 'worn', colour: 'yellow', hunt: 'yellow' }, { kind: 'part', colour: 'red' }],
    [{ kind: 'fetch', colour: 'green', object: 'cup' }, { kind: 'object', object: 'book' }],
  ];

  for (const [fault, action] of attempts) {
    const after = play(broken(fault), [action]);

    assert.deepEqual(after.fault, fault);
    assert.equal(after.malfunction, 1);
    assert.deepEqual(after.events, [{ kind: 'no-effect' }]);
  }
});

test('the narrator says how to do each repair with the device cast for it, in both languages', () => {
  const kit = kitWith({ tighten: 'pico-panel', dial: 'music-keyboard', part: 'parent', object: null });

  const lines = (['loose', 'pressure', 'worn', 'fetch'] as const).map(fault => useLine(fault, kit));

  assert.deepEqual(lines, ['cockpit-use-tighten-pico-panel', 'cockpit-use-dial-music-keyboard', 'cockpit-use-part-parent', null]);
  assert.equal(PHRASES.en['cockpit-use-dial-music-keyboard'], 'Adjust the pressure on the music keyboard.');
  assert.equal(PHRASES.nl['cockpit-use-dial-music-keyboard'], 'Stel de druk in op het muziekkeyboard.');
});
