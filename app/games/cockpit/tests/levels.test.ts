import test from 'node:test';
import assert from 'node:assert/strict';
import { COCKPIT_LEVELS, MAX_LEVEL, cockpitLevel, levelNumber } from '../levels.ts';
import { MODULES } from '#shared/plans.ts';

test('each level adds at most one new kind of breakdown, and none is taken away', () => {
  const kinds = COCKPIT_LEVELS.map(level => level.settings.faults);

  const added = kinds.slice(1).map((now, index) => now.filter(kind => !kinds[index].includes(kind)));
  const dropped = kinds.slice(1).map((now, index) => kinds[index].filter(kind => !now.includes(kind)));

  assert.ok(added.every(list => list.length <= 1));
  assert.ok(dropped.every(list => list.length === 0));
});

test('the ladder never gets easier: fuses only shorten, codes only lengthen', () => {
  const settings = COCKPIT_LEVELS.map(level => level.settings);

  const pairs = settings.slice(1).map((now, index) => [settings[index], now] as const);

  assert.ok(pairs.every(([before, now]) => now.fuse.quick <= before.fuse.quick && now.fuse.search <= before.fuse.search));
  assert.ok(pairs.every(([before, now]) => now.codeLength >= before.codeLength));
});

test('every level stays inside what a game plan may set', () => {
  const specs = Object.fromEntries(MODULES.cockpit.parameters.flatMap(spec => (spec.kind === 'number' ? [[spec.name, spec]] : [])));
  const within = (name: string, value: number) => value >= specs[name].min && value <= specs[name].max;

  for (const { settings } of COCKPIT_LEVELS) {
    assert.ok(within('seconds', settings.seconds) && within('faultGapMin', settings.faultGap.min) && within('faultGapMax', settings.faultGap.max));
    assert.ok(within('fuseQuick', settings.fuse.quick) && within('fuseSearch', settings.fuse.search));
    assert.ok(within('codeLength', settings.codeLength) && within('asteroidGap', settings.asteroidGap));
  }
});

test('a level out of range is the nearest real one', () => {
  const numbers = [0, -3, 2, 99, 2.5, 'three'].map(levelNumber);

  assert.deepEqual(numbers, [1, 1, 2, MAX_LEVEL, 1, 1]);
  assert.equal(cockpitLevel(99), COCKPIT_LEVELS.at(-1));
});
