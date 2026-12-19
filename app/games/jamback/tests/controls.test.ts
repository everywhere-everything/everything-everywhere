import test from 'node:test';
import assert from 'node:assert/strict';
import { keyCommand } from '../tv/src/controls.ts';
import { freshJamback } from '#games/jamback/jamback.ts';

test('number keys pick the song\'s colour', () => {
  const command = keyCommand('Digit4', freshJamback());

  assert.deepEqual(command, { type: 'jamback-colour', colour: 'blue' });
});

test('a band key switches that member the other way', () => {
  const box = freshJamback();

  const beat = keyCommand('KeyQ', box);
  const bass = keyCommand('KeyW', box);

  assert.deepEqual(beat, { type: 'jamback-slot', slot: 'beat', state: 'off' });
  assert.deepEqual(bass, { type: 'jamback-slot', slot: 'bass', state: 'on' });
});

test('letter keys bring in a thing and choose the part', () => {
  const box = freshJamback();

  assert.deepEqual(keyCommand('KeyG', box), { type: 'jamback-thing', sound: 'mystery' });
  assert.deepEqual(keyCommand('KeyX', box), { type: 'jamback-part', part: 'chorus' });
  assert.equal(keyCommand('KeyP', box), undefined);
});
