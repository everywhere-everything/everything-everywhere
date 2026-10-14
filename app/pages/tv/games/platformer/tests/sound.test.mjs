import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorld, stepWorld, spawn, restartWorld } from '../../../../../../dist/platformer/world.js';
import { cues } from '../../../../../../dist/platformer/sound.js';

const still = { move: 0, jump: false, run: false };
function withPlayer(player, extra = {}) { return { ...createWorld(), tick: 5, players: { p: player }, active: ['p'], ...extra }; }

test('the first tick and every restart play the start cue', () => {
  const fresh = createWorld();

  const first = stepWorld(fresh, { p: still });
  const second = stepWorld(first, { p: still });
  const restarted = restartWorld(second);

  assert.deepEqual(cues(fresh, first), ['start']);
  assert.deepEqual(cues(first, second), []);
  assert.deepEqual(cues(restarted, stepWorld(restarted, { p: still })), ['start']);
});

test('a jump from the ground plays one jump cue', () => {
  const before = stepWorld(withPlayer(spawn('p')), { p: still });

  const after = stepWorld(before, { p: { ...still, jump: true } });
  const held = stepWorld(after, { p: { ...still, jump: true } });

  assert.deepEqual(cues(before, after), ['jump']);
  assert.deepEqual(cues(after, held), []);
});

test('dropping into a gap plays one fall cue, and the respawn is silent', () => {
  const edge = withPlayer({ ...spawn('p'), x: 410, y: 595, vy: 300, grounded: false });

  const frames = [edge];
  for (let i = 0; i < 120; i++) frames.push(stepWorld(frames.at(-1), { p: still }));
  const heard = frames.slice(1).flatMap((frame, i) => cues(frames[i], frame));

  assert.equal(frames.at(-1).players.p.rescues, 1);
  assert.deepEqual(heard, ['fall']);
});

test('collecting a diamond and winning each play once', () => {
  const before = withPlayer(spawn('p'));
  const collected = { ...before, collected: [0] };
  const won = { ...collected, won: true };

  const result = [cues(before, collected), cues(collected, won), cues(won, won)];

  assert.deepEqual(result, [['diamond'], ['win'], []]);
});
