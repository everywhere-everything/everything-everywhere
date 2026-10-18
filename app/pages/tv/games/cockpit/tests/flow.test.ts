import test from 'node:test';
import assert from 'node:assert/strict';
import { autopilot, begin, branch, record, replayTo, SCENARIOS, startWorld, step, inputFor, type Take } from '../src/flow.ts';
import { PART_COLOURS } from '#shared/protocol.ts';
import { DEFAULT_SETTINGS, SECOND, stepWorld, type World } from '../src/world.ts';

const takeOf = (scenario: Take['scenario'], inputs: Take['inputs'] = []): Take => ({ scenario, seed: 5, settings: DEFAULT_SETTINGS, inputs });

test('each scenario starts at its moment: the fault it names open, or none yet', () => {
  const worlds = Object.fromEntries(SCENARIOS.map(scenario => [scenario, startWorld(scenario, 5, DEFAULT_SETTINGS)]));

  assert.equal(worlds['take-off'].tick, 0);
  assert.equal(worlds['take-off'].fault, null);
  assert.equal(worlds.loose.fault?.kind, 'loose');
  assert.equal(worlds.worn.fault?.kind, 'worn');
  assert.equal(worlds.fetch.fault?.kind, 'fetch');
  assert.equal(worlds.pressure.fault?.kind, 'pressure');
  assert.equal(worlds['left-open'].tick - (worlds['left-open'].faultSince ?? 0), 10 * SECOND);
  assert.equal(worlds['last-seconds'].fault, null);
  assert.equal(DEFAULT_SETTINGS.seconds * SECOND - worlds['last-seconds'].tick, 15 * SECOND);
  for (const scenario of SCENARIOS.filter(item => item !== 'take-off')) assert.ok(startWorld(scenario, 5, DEFAULT_SETTINGS).rings.length > 0, scenario);
});

test('a take plays back the same flight, and replaying to a moment matches playing up to it', () => {
  const opening = startWorld('loose', 5, DEFAULT_SETTINGS);
  const code = opening.fault?.kind === 'loose' ? opening.fault.code : [];
  const take = takeOf('loose', [
    { tick: opening.tick + 10, pilot: { x: 0.5, y: 0 } },
    ...code.map((digit, index) => ({ tick: opening.tick + 60 + index, actions: [{ kind: 'tighten' as const, colour: PART_COLOURS[digit - 1] }] })),
  ]);

  let run = begin(take);
  while (run.world.tick < opening.tick + 200) run = step(run, inputFor(take, run));
  const replayed = replayTo(take, opening.tick + 200);

  assert.deepEqual(replayed.world, run.world);
  assert.equal(run.world.fault, null);
  assert.deepEqual(run.moments.filter(moment => moment.kind === 'code').map(moment => moment.text), [1, 2, 3, 4, 5].map(entered => `Code: ${entered} of 5 digits in`));
  assert.ok(run.moments.some(moment => moment.kind === 'fixed'));
});

test('acting at an earlier moment drops what came after and starts a new branch', () => {
  const take = takeOf('take-off', [{ tick: 10, pilot: { x: 1, y: 0 } }, { tick: 500, pilot: { x: -1, y: 0 } }]);

  const branched = record(branch(take, 300), { tick: 300, lever: 'break' });

  assert.deepEqual(branched.inputs, [{ tick: 10, pilot: { x: 1, y: 0 } }, { tick: 300, lever: 'break' }]);
  assert.notEqual(replayTo(branched, 301).world.fault, null);
});

test('inputs for the same tick are merged', () => {
  const take = record(record(takeOf('loose'), { tick: 7, actions: [{ kind: 'tighten', colour: 'red' }] }), { tick: 7, notes: ['phone ignored'], actions: [{ kind: 'dial', level: 0.2 }] });

  assert.deepEqual(take.inputs, [{ tick: 7, actions: [{ kind: 'tighten', colour: 'red' }, { kind: 'dial', level: 0.2 }], notes: ['phone ignored'] }]);
});

test('the autopilot flies through more rings than holding still', () => {
  let flown = { ...startWorld('take-off', 3, DEFAULT_SETTINGS), nextFault: Infinity };
  let still = flown;
  const calm = { pilot: 'left' as const, breaks: 0, fixes: 0, swaps: 0 };

  for (let i = 0; i < 40 * SECOND; i++) {
    flown = stepWorldWith(flown, autopilot(flown), calm);
    still = stepWorldWith(still, { x: 0, y: 0 }, calm);
  }

  assert.ok(flown.collected > still.collected, `${flown.collected} against ${still.collected}`);
});

function stepWorldWith(world: World, pilot: { x: number; y: number }, direction: Parameters<typeof stepWorld>[2]): World {
  return stepWorld(world, { pilot, actions: [], horn: false }, direction);
}
