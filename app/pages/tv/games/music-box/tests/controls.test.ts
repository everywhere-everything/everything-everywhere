import test from 'node:test';
import assert from 'node:assert/strict';
import { keyCommand } from '../src/controls.ts';
import { freshMusicBox } from '#shared/music-box.ts';

test('number keys pick the song\'s colour', () => {
  const command = keyCommand('Digit4', freshMusicBox());

  assert.deepEqual(command, { type: 'music-box-colour', colour: 'blue' });
});

test('a band key switches that member the other way', () => {
  const box = freshMusicBox();

  const beat = keyCommand('KeyQ', box);
  const bass = keyCommand('KeyW', box);

  assert.deepEqual(beat, { type: 'music-box-slot', slot: 'beat', state: 'off' });
  assert.deepEqual(bass, { type: 'music-box-slot', slot: 'bass', state: 'on' });
});

test('letter keys bring in a thing and choose the part', () => {
  const box = freshMusicBox();

  assert.deepEqual(keyCommand('KeyG', box), { type: 'music-box-thing', sound: 'mystery' });
  assert.deepEqual(keyCommand('KeyX', box), { type: 'music-box-part', part: 'chorus' });
  assert.equal(keyCommand('KeyP', box), undefined);
});
