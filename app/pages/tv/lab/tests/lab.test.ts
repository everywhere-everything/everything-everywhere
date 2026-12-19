import test from 'node:test';
import assert from 'node:assert/strict';
import { emptyPlayed, play } from '#devices/music-keyboard/lab/keyboard-state.ts';
import { layout } from '#devices/controllers/lab/controllers.ts';

test('a key shows as held from its press until its release, whichever way the keyboard releases it', () => {
  const pressed = play(play(emptyPlayed(), [0x90, 60, 100]), [0x90, 64, 30]);

  const released = play(play(pressed, [0x80, 60, 0]), [0x90, 64, 0]);

  assert.deepEqual([...pressed.held], [[60, 100], [64, 30]]);
  assert.deepEqual([...released.held], []);
});

test('knobs keep their last position and the bend wheel rests in the middle', () => {
  const turned = play(play(emptyPlayed(), [0xb0, 1, 64]), [0xb0, 1, 127]);

  const bent = play(turned, [0xe0, 0, 64]);

  assert.equal(bent.controls.get(1), 127);
  assert.equal(bent.bend, 0);
});

test('controller cards share the screen in two columns', () => {
  const boxes = layout(3, 1000, 600, 10);

  assert.equal(boxes.length, 3);
  assert.equal(boxes[1].x, boxes[0].x + boxes[0].w + 10);
  assert.equal(boxes[2].y, boxes[0].y + boxes[0].h + 10);
});
