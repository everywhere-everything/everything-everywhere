import test from 'node:test';
import assert from 'node:assert/strict';
import { bestObject, fetchObjectFor, steadyObject, topLabel, STEADY_OBJECT_READINGS } from '../src/objects.ts';

test('detector labels become the objects the game asks for', () => {
  assert.equal(fetchObjectFor('cup'), 'cup');
  assert.equal(fetchObjectFor('Teddy Bear'), 'teddy-bear');
  assert.equal(fetchObjectFor('person'), null);
});

test('the most confident known object wins, and doubtful or unknown ones are ignored', () => {
  const object = bestObject([{ label: 'person', score: 0.99 }, { label: 'cup', score: 0.6 }, { label: 'book', score: 0.8 }, { label: 'banana', score: 0.3 }]);

  assert.equal(object, 'book');
  assert.equal(bestObject([{ label: 'cup', score: 0.2 }, { label: 'person', score: 0.9 }]), null);
});

test('an object counts only once it holds steady', () => {
  const same = Array.from({ length: STEADY_OBJECT_READINGS }, () => 'cup' as const);

  assert.equal(steadyObject(same.slice(1)), null);
  assert.equal(steadyObject(same), 'cup');
  assert.equal(steadyObject([...same.slice(1), 'book']), null);
  assert.equal(steadyObject([null, null, null, null]), null);
});

test('the phone names the most confident thing it sees, even one the game does not ask for', () => {
  const label = topLabel([{ label: 'Cup', score: 0.45 }, { label: 'Person', score: 0.8 }]);

  assert.equal(label, 'person');
  assert.equal(topLabel([]), null);
});
