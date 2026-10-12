import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorld, stepWorld, spawn } from '../../../dist/platformer/world.js';
import { cues } from '../../../dist/platformer/sound.js';

const still = { move: 0, jump: false, run: false };
function withPlayer(player, extra = {}) { return { ...createWorld(), players: { p: player }, active: ['p'], ...extra }; }

test('a jump from the ground plays one jump cue', () => {
  const before = stepWorld(withPlayer(spawn('p')), { p: still });

  const after = stepWorld(before, { p: { ...still, jump: true } });
  const held = stepWorld(after, { p: { ...still, jump: true } });

  assert.deepEqual(cues(before, after), ['jump']);
  assert.deepEqual(cues(after, held), []);
});

test('falling into a gap plays a rescue cue instead of a jump', () => {
  const before = withPlayer({ ...spawn('p'), x: 410, y: 810, vy: 900, grounded: false });

  const after = stepWorld(before, { p: still });

  assert.deepEqual(cues(before, after), ['rescue']);
});

test('collecting a diamond and winning each play once', () => {
  const before = withPlayer(spawn('p'));
  const collected = { ...before, collected: [0] };
  const won = { ...collected, won: true };

  const result = [cues(before, collected), cues(collected, won), cues(won, won)];

  assert.deepEqual(result, [['diamond'], ['win'], []]);
});
