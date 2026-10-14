import test from 'node:test';
import assert from 'node:assert/strict';
import { checkProfile, controlKind, describeProfile, emptyProfile, keyRange, learn, readMessage, touch, type MidiProfile } from '../midi-profile.ts';

function played(...messages: number[][]): MidiProfile {
  return messages.reduce((profile, bytes) => {
    const event = readMessage(bytes);
    return event ? learn(profile, event) : profile;
  }, emptyProfile());
}

test('keys, controls, bend, aftertouch and programs are read on any channel; releases are not', () => {
  assert.deepEqual(readMessage([0x93, 60, 100]), { kind: 'key', channel: 3, note: 60, velocity: 100 });
  assert.deepEqual(readMessage([0xb0, 1, 64]), { kind: 'control', channel: 0, number: 1, value: 64 });
  assert.deepEqual(readMessage([0xe0, 0, 64]), { kind: 'bend', channel: 0, value: 8192 });
  assert.deepEqual(readMessage([0xd0, 40]), { kind: 'aftertouch', channel: 0 });
  assert.deepEqual(readMessage([0xc0, 5]), { kind: 'program', channel: 0 });
  assert.equal(readMessage([0x90, 60, 0]), undefined);
  assert.equal(readMessage([0x80, 60, 0]), undefined);
});

test('an identity reply gives the maker, model and firmware, with a one-byte or a three-byte maker', () => {
  const korg = readMessage([0xf0, 0x7e, 0x00, 0x06, 0x02, 0x42, 0x2c, 0x01, 0x05, 0x00, 0x01, 0x00, 0x02, 0x03, 0xf7]);
  const novation = readMessage([0xf0, 0x7e, 0x7f, 0x06, 0x02, 0x00, 0x20, 0x29, 0x01, 0x00, 0x10, 0x00, 0x00, 0x00, 0x01, 0x07, 0xf7]);

  assert.deepEqual(korg, { kind: 'identity', identity: { manufacturer: [0x42], family: 0xac, model: 5, version: '01000203' } });
  assert.deepEqual(novation, { kind: 'identity', identity: { manufacturer: [0x00, 0x20, 0x29], family: 1, model: 16, version: '00000107' } });
  assert.equal(readMessage([0xf0, 0x43, 0x10, 0x4c, 0xf7]), undefined);
});

test('the keys played give the keyboard\'s size, exactly when the span is a usual size', () => {
  const full = played([0x90, 36, 80], [0x90, 84, 80]);
  const partial = played([0x90, 48, 80], [0x90, 60, 80]);

  assert.deepEqual(keyRange(full), { lowest: 36, highest: 84, span: 49, size: 'matches' });
  assert.deepEqual(keyRange(partial), { lowest: 48, highest: 60, span: 13, size: 'at-least' });
  assert.equal(keyRange(emptyProfile()), null);
});

test('a control that takes many values is a knob, one that only switches is a button, and pedals are pedals', () => {
  const profile = played([0xb0, 1, 10], [0xb0, 1, 20], [0xb0, 1, 30], [0xb0, 20, 127], [0xb0, 20, 0], [0xb0, 64, 127], [0xb0, 64, 0], [0xb0, 0, 1]);

  assert.deepEqual(profile.controls.map(controlKind), ['knob', 'button', 'pedal', 'other']);
});

test('pads on channel 10 are counted apart from the keys', () => {
  const profile = played([0x99, 36, 100], [0x99, 38, 100], [0x90, 60, 100]);

  assert.deepEqual(profile.pads, [36, 38]);
  assert.deepEqual(profile.notes, [60]);
});

test('varied velocities mean touch-sensitive keys; many keys at one velocity mean none', () => {
  const sensitive = played([0x90, 60, 20], [0x90, 62, 70], [0x90, 64, 120]);
  const fixed = played(...[60, 62, 64, 65, 67].map(note => [0x90, note, 100]));

  assert.equal(touch(sensitive), 'touch-sensitive');
  assert.equal(touch(fixed), 'fixed');
  assert.equal(touch(played([0x90, 60, 100])), 'unknown');
});

test('nothing new learnt gives back the same profile', () => {
  const profile = played([0x90, 60, 100], [0xb0, 1, 5]);

  assert.equal(learn(profile, { kind: 'key', channel: 0, note: 60, velocity: 100 }), profile);
  assert.equal(learn(profile, { kind: 'control', channel: 0, number: 1, value: 5 }), profile);
});

test('what was learnt reads as short lines', () => {
  const profile = played(
    [0xf0, 0x7e, 0x00, 0x06, 0x02, 0x42, 0x2c, 0x01, 0x05, 0x00, 0x01, 0x00, 0x02, 0x03, 0xf7],
    [0x90, 36, 30], [0x90, 96, 90], [0x90, 60, 120],
    [0xb0, 1, 1], [0xb0, 1, 2], [0xb0, 1, 3], [0xb0, 64, 127], [0xe0, 0, 70],
  );

  assert.deepEqual(describeProfile({ ...profile, sound: 'yes' }), [
    'Korg, model 5, firmware 01000203', '61 keys (C2 to C7)', '1 knob, fader or wheel', 'sustain pedal', 'pitch bend wheel', 'touch-sensitive keys', 'makes its own sound',
  ]);
});

test('a stored profile is checked, and nonsense becomes an empty profile', () => {
  const profile = played([0x90, 60, 100], [0xb0, 74, 9]);

  assert.deepEqual(checkProfile(JSON.parse(JSON.stringify(profile))), profile);
  assert.deepEqual(checkProfile({ notes: [500, 'a', 61], controls: [{ number: 999 }], sound: 'loud' }), { ...emptyProfile(), notes: [61] });
  assert.deepEqual(checkProfile(null), emptyProfile());
});
