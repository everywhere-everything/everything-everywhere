import test from 'node:test';
import assert from 'node:assert/strict';
import { createDesigner, describeHome, DESIGNER_SYSTEM } from '../src/gamekeeper/designer.ts';
import { openStore } from '../src/store.ts';
import type { JsonRequest, Provider } from '../src/gamekeeper/provider.ts';
import { BUILT_IN_WORLDS } from '../../shared/worlds.ts';

function scripted(answer: unknown): Provider & { asked: JsonRequest[] } {
  const asked: JsonRequest[] = [];
  return {
    asked, state: () => 'ready', turn: async () => { throw new Error('not used'); },
    json: async request => {
      asked.push(request);
      return { value: answer, usage: [{ provider: 'claude', model: 'claude-opus-5-5', layer: 2, purpose: 'design', inputTokens: 900, outputTokens: 300, cacheReadTokens: 0, cacheWriteTokens: 0, costUsd: 0.01 }] };
    },
  };
}
const none: Provider = { state: () => 'not-set-up', turn: async () => { throw new Error('none'); }, json: async () => { throw new Error('none'); } };

const HOME = {
  inventory: { items: [{ kind: 'dualsense' as const, count: 2, note: '' }, { kind: 'keyboard' as const, count: 1, note: '' }], places: [{ name: 'Behind the sofa', note: 'quiet corner' }] },
  connected: { tv: 1, pi: 1, dualsense: 2, parent: 1 }, players: 2, ages: '5 and 8', summary: 'The crew found a lost moon.', world: BUILT_IN_WORLDS[1],
};
const ANSWER = {
  game: 'cockpit', title: 'Rescue on the Moon', summary: 'A calm flight to a lost moon.',
  parameters: { goal: 99, seconds: 900, faultGapMin: 20, faultGapMax: 35, faults: ['loose', 'pressure'] },
  levers: ['break', 'fix', 'owl-on'], premise: 'A tiny moon called for help.', artBrief: 'Night, stars, soft music.',
  checklist: ['The pilot sits on the left seat', 'The repairer goes behind the sofa'], why: 'Two players, two controllers, no camera needed.',
};

test('the designer is told about devices, places, ages and the casting, but never names', () => {
  const home = describeHome(HOME);

  assert.match(home, /PS5 controller \(DualSense\): here now 2/);
  assert.match(home, /Keyboard: the family has one/);
  assert.match(home, /Behind the sofa: quiet corner/);
  assert.match(home, /the children are 5 and 8/);
  assert.match(home, /repairer pick-colour: dualsense/);
  assert.match(home, /The world: Mossbeard Wood/);
  assert.match(home, /cockpit is called "Balloon" here/);
  assert.match(DESIGNER_SYSTEM, /never use names/);
});

test('a designed plan is checked against its game and waits as a designer plan', async () => {
  const store = openStore(':memory:');
  const claude = scripted(ANSWER);
  const designer = createDesigner({ store, providers: { claude, openai: none }, home: () => HOME, note: () => {} });

  const { plan, why } = await designer.design('Something calm, 20 minutes');

  assert.equal(plan.by, 'designer');
  assert.equal(plan.parameters.seconds, 300);
  assert.deepEqual(plan.levers, ['break', 'fix']);
  assert.equal(plan.story.premise, 'A tiny moon called for help.');
  assert.equal(why, 'Two players, two controllers, no camera needed.');
  assert.equal(store.get('plans')?.[0].id, plan.id);
  assert.equal(claude.asked[0].layer, 2);
  assert.match(claude.asked[0].prompt, /The parent asks: Something calm, 20 minutes/);
  assert.equal(store.usageByPurpose(new Date(0))[0].purpose, 'design');
});

test('without a key the designer says so', async () => {
  const designer = createDesigner({ store: openStore(':memory:'), providers: { claude: none, openai: none }, home: () => HOME, note: () => {} });

  await assert.rejects(designer.design('anything'), /no AI key/);
});
