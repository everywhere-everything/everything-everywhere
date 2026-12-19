import test from 'node:test';
import assert from 'node:assert/strict';
import { labAck, roomAck, type Room } from '../src/lab-ack.ts';
import { NO_PAPER } from '#devices/paper/paper.ts';

function room(change: Partial<Room> = {}): Room {
  return { lab: 'open', tv: 'seen', phones: 0, panels: 0, deck: null, midi: null, spotify: 'not-set-up', paper: NO_PAPER, ...change };
}

test('a button for a device that is not there says so instead of passing in silence', () => {
  const buzz = labAck({ type: 'lab-pico-buzz' }, room());
  const note = labAck({ type: 'lab-midi-note', note: 60 }, room());
  const phones = labAck({ type: 'lab-phone-buzz' }, room());

  assert.deepEqual(buzz, { outcome: 'not-possible', text: 'No Pico panel is connected.' });
  assert.equal(note?.outcome, 'not-possible');
  assert.equal(phones?.outcome, 'not-possible');
});

test('a keyboard that takes no notes back is named in the answer', () => {
  const midi = { name: 'Keystation 49', output: 'absent' as const, profile: { identity: null, notes: [], pads: [], velocities: [], controls: [], bend: 'not-seen' as const, aftertouch: 'not-seen' as const, programs: 'not-seen' as const, sound: 'unknown' as const } };

  const ack = labAck({ type: 'lab-midi-chime' }, room({ midi }));

  assert.deepEqual(ack, { outcome: 'not-possible', text: 'Keystation 49 takes no notes back.' });
});

test('a TV button says when no TV has reported lately', () => {
  const seen = labAck({ type: 'lab-sound', sound: { kind: 'tune' } }, room());
  const unseen = labAck({ type: 'lab-sound', sound: { kind: 'tune' } }, room({ tv: 'not-seen' }));

  assert.equal(seen?.outcome, 'done');
  assert.equal(unseen?.outcome, 'not-possible');
});

test('the setup page\'s own commands are answered only while the lab is open', () => {
  const inLab = roomAck({ type: 'paper-scan' }, room());
  const outside = roomAck({ type: 'paper-scan' }, room({ lab: 'closed' }));

  assert.deepEqual(inLab, { outcome: 'not-possible', text: 'No scanner is chosen on the setup page.' });
  assert.equal(outside, undefined);
});

test('phone readings and the TV\'s own notes are not answered', () => {
  const reading = labAck({ type: 'lab-phone-report', report: { kind: 'delay', ms: 20 } }, room());
  const tvNote = labAck({ type: 'lab-tv-note', text: 'Played the finale.' }, room());

  assert.equal(reading, undefined);
  assert.equal(tvNote, undefined);
});
