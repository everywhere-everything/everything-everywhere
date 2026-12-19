import test from 'node:test';
import assert from 'node:assert/strict';
import { readRow, soundFor, steadyRow, type Seen } from '../phone/row.ts';

// A thing seen at `left` across the picture, a tenth of the picture wide.
const at = (label: string, left: number, score = 0.8): Seen => ({ label, score, left, width: 0.1 });

test('cup, cup, banana in a line reads left to right, whatever order the detector lists them in', () => {
  const seen = [at('banana', 0.4), at('cup', 0.1), at('cup', 0.25)];

  const row = readRow(seen);

  assert.deepEqual(row, ['ring', 'ring', 'bounce']);
});

test('a wide gap in the line is a rest', () => {
  const seen = [at('cup', 0.05), at('cup', 0.17), at('banana', 0.6)];

  const row = readRow(seen);

  assert.deepEqual(row, ['ring', 'ring', 'rest', 'bounce']);
});

test('people, pets, furniture and unsure readings are left out of the row', () => {
  const seen = [at('person', 0.0), at('cup', 0.2), at('dining table', 0.3), at('dog', 0.5), at('apple', 0.7, 0.3), at('book', 0.8)];

  const row = readRow(seen);

  assert.deepEqual(row, ['ring', 'rest', 'snap']);
});

test('a thing the game has no sound for still plays, as a mystery', () => {
  assert.equal(soundFor('toothbrush'), 'mystery');
  assert.equal(soundFor('Teddy Bear'), 'thump');
  assert.equal(soundFor('person'), null);
});

test('a row holds at most eight steps', () => {
  const seen = Array.from({ length: 10 }, (_, i) => at('cup', i * 0.1, 0.9)).map(item => ({ ...item, width: 0.09 }));

  const row = readRow(seen);

  assert.equal(row.length, 8);
});

test('a row counts once the camera has read the same one for a second', () => {
  const settling = [['ring'], ['ring', 'bounce'], ['ring', 'bounce'], ['ring', 'bounce']] as const;
  const settled = [...settling, ['ring', 'bounce']] as const;

  assert.equal(steadyRow(settling.map(row => [...row])), null);
  assert.deepEqual(steadyRow(settled.map(row => [...row])), ['ring', 'bounce']);
  assert.equal(steadyRow([[], [], [], []]), null);
});
