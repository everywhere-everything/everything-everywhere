import test from 'node:test';
import assert from 'node:assert/strict';
import { BUILT_IN_PLANS, checkPlan, MODULES } from '../plans.ts';

test('every built-in plan passes its own check unchanged', () => {
  const checked = BUILT_IN_PLANS.map(checkPlan);

  assert.deepEqual(checked, BUILT_IN_PLANS);
});

test('a plan cannot ask a game for more than its module allows', () => {
  const raw = {
    id: 'too-much', game: 'cockpit', title: 'Turbo', by: 'built-in',
    parameters: { seconds: 4000, faultGapMin: 30, faultGapMax: 5, faults: ['loose', 'explode'], gravity: 9 },
    checklist: ['Hide the cushions'],
  };

  const plan = checkPlan(raw);

  assert.deepEqual(plan?.parameters, { seconds: 300, faultGapMin: 30, faultGapMax: 30, faults: ['loose'], fuseQuick: 15, fuseSearch: 30, codeLength: 5, asteroidGap: 6 });
  assert.equal(plan?.by, 'built-in');
  assert.deepEqual(plan?.checklist, ['Hide the cushions']);
});

test('plans for unknown games or with odd ids are refused, and missing parts take the defaults', () => {
  assert.equal(checkPlan({ id: 'x', game: 'chess' }), undefined);
  assert.equal(checkPlan({ id: 'Not OK!', game: 'firefly' }), undefined);
  assert.deepEqual(checkPlan({ id: 'jar', game: 'firefly' })?.parameters, { goal: 20 });
});
