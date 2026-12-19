import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorld, stepWorld, spawn, restartWorld, ballsAt, walkersAt } from '../../../../../../dist/platformer/world.js';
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

test('a swinging ball that sends a player back plays one bump, and the respawn is silent', () => {
  const ball = ballsAt(1, 1)[0];
  const before = { ...createWorld(1), tick: 1, players: { p: { ...spawn('p'), x: ball.x - 15, y: ball.y - 22, grounded: false } }, active: ['p'] };

  const hit = stepWorld(before, { p: still });
  const next = stepWorld(hit, { p: still });

  assert.equal(hit.players.p.rescues, 1);
  assert.deepEqual(cues(before, hit), ['bump']);
  assert.deepEqual(cues(hit, next), []);
});

test('a little man that sends a player back plays one bump', () => {
  const man = walkersAt(1, 2)[0];
  const before = { ...createWorld(2), tick: 1, players: { p: { ...spawn('p'), x: man.x - 10 } }, active: ['p'] };

  const hit = stepWorld(before, { p: still });

  assert.equal(hit.players.p.rescues, 1);
  assert.deepEqual(cues(before, hit), ['bump']);
});
