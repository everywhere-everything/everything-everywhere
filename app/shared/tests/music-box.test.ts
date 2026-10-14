import test from 'node:test';
import assert from 'node:assert/strict';
import { bringThing, clearThing, freshMusicBox, rowIndex, setRow, thingRow } from '../music-box.ts';

test('a round starts with only the beat playing', () => {
  const box = freshMusicBox();

  assert.equal(box.slots.beat, 'on');
  assert.equal(box.slots.bass, 'off');
  assert.deepEqual(box.things, { 'thing-1': null, 'thing-2': null });
});

test('things fill the empty slots first, then the oldest leaves for the newest', () => {
  const box = freshMusicBox();

  const one = bringThing(box, 'ring');
  const two = bringThing(one, 'thump');
  const three = bringThing(two, 'snap');

  assert.deepEqual(one.things, { 'thing-1': ['ring'], 'thing-2': null });
  assert.deepEqual(two.things, { 'thing-1': ['ring'], 'thing-2': ['thump'] });
  assert.deepEqual(three.things, { 'thing-1': ['thump'], 'thing-2': ['snap'] });
  assert.equal(three.arrivals, 3);
});

test('a thing that arrives switches its slot on', () => {
  const box = freshMusicBox();
  const silenced = { ...box, slots: { ...box.slots, 'thing-1': 'off' as const } };

  const after = bringThing(silenced, 'bounce');

  assert.equal(after.slots['thing-1'], 'on');
});

test('a thing let go leaves its slot empty', () => {
  const box = bringThing(freshMusicBox(), 'ring');

  const after = clearThing(box, 'thing-1');

  assert.equal(after.things['thing-1'], null);
});

test('a row replaces what its slot held, and the same row again changes nothing', () => {
  const box = freshMusicBox();

  const first = setRow(box, 'thing-2', ['ring', 'ring', 'bounce']);
  const again = setRow(first, 'thing-2', ['ring', 'ring', 'bounce']);

  assert.deepEqual(first.things['thing-2'], ['ring', 'ring', 'bounce']);
  assert.equal(first.arrivals, 1);
  assert.equal(again, first);
});

test('a row from a device needs one to eight known steps and at least one thing', () => {
  assert.deepEqual(thingRow(['ring', 'rest', 'bounce']), ['ring', 'rest', 'bounce']);
  assert.equal(thingRow([]), undefined);
  assert.equal(thingRow(['rest', 'rest']), undefined);
  assert.equal(thingRow(['ring', 'boing']), undefined);
  assert.equal(thingRow(Array(9).fill('ring')), undefined);
});

test('a row of three comes round to its start again every three bars', () => {
  const row = ['ring', 'ring', 'bounce'] as const;

  const starts = [0, 1, 2, 3].map(bar => rowIndex([...row], bar, 0));

  assert.deepEqual(starts, [0, 2, 1, 0]);
});
