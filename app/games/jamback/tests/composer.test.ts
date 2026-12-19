import test from 'node:test';
import assert from 'node:assert/strict';
import { composeBar, midi, stepTime, STYLES, tuneNotes } from '../tv/src/composer.ts';
import { freshJamback } from '#games/jamback/jamback.ts';
import { SONG_COLOURS } from '#shared/protocol.ts';
import type { BandSlot, JambackDirection, SongColour, SongPart, ThingSound, ThingStep } from '#shared/protocol.ts';

// A band with every member playing, in the given colour and part.
function fullBand(colour: SongColour, part: SongPart = 'verse', things: [ThingSound | null, ThingSound | null] = ['ring', 'bounce']): JambackDirection {
  const box = freshJamback();
  const slots = { beat: 'on', bass: 'on', chords: 'on', tune: 'on', 'thing-1': 'on', 'thing-2': 'on' } as const;
  const row = (thing: ThingSound | null) => (thing ? [thing] : null);
  return { ...box, colour, part, slots, things: { 'thing-1': row(things[0]), 'thing-2': row(things[1]) } };
}

const voicesOf = (hits: { voice: string }[]) => new Set(hits.map(hit => hit.voice));
const slotsOf = (hits: { slot: BandSlot }[]) => new Set(hits.map(hit => hit.slot));

test('note names read as MIDI numbers', () => {
  assert.equal(midi('A4'), 69);
  assert.equal(midi('C4'), 60);
  assert.equal(midi('Eb2'), 39);
});

test('in every colour the bar opens on a kick while the beat plays', () => {
  for (const colour of SONG_COLOURS) {
    const hits = composeBar(fullBand(colour), 0, 0, 1);

    assert.ok(hits.some(hit => hit.voice === 'kick' && hit.step === 0), colour);
  }
});

test('a member of the band that is switched off plays nothing', () => {
  const box = fullBand('yellow');
  const quiet = { ...box, slots: { ...box.slots, bass: 'off', tune: 'off' } } as const;

  const hits = composeBar(quiet, 0, 0, 1);

  assert.ok(!slotsOf(hits).has('bass'));
  assert.ok(!slotsOf(hits).has('tune'));
  assert.ok(slotsOf(hits).has('chords'));
});

test('an empty thing slot is silent and a filled one plays its kind of sound', () => {
  const hits = composeBar(fullBand('green', 'verse', [null, 'thump']), 0, 0, 1);

  assert.ok(!slotsOf(hits).has('thing-1'));
  assert.deepEqual([...voicesOf(hits.filter(hit => hit.slot === 'thing-2'))], ['thump']);
});

test('the tune plays from its colour\'s scale, or from the chord when it is an arpeggio', () => {
  for (const colour of SONG_COLOURS) {
    const style = STYLES[colour];

    const bars = Array.from({ length: 16 }, (_, bar) => ({ bar, hits: composeBar(fullBand(colour), bar, bar, 42).filter(hit => hit.slot === 'tune') }));

    for (const { bar, hits } of bars) {
      const allowed = new Set((style.tune === 'arp' ? style.chords[bar % 4] : style.scale).map(note => note % 12));
      assert.ok(hits.length > 0, colour);
      for (const note of hits.flatMap(hit => hit.notes)) assert.ok(allowed.has(note % 12), `${colour}: ${note}`);
    }
  }
});

test('the same bar and seed always give the same song', () => {
  const box = fullBand('blue', 'chorus');

  const first = composeBar(box, 5, 1, 99);
  const again = composeBar(box, 5, 1, 99);

  assert.deepEqual(first, again);
});

test('the tune comes home to the chord\'s root at the end of each phrase', () => {
  const style = STYLES.yellow;

  const notes = tuneNotes(style, 3, 7);

  assert.equal(notes.at(-1)! % 12, style.roots[3] % 12);
});

test('a break drops the kick and the bass and holds the chords', () => {
  const hits = composeBar(fullBand('red', 'break'), 0, 0, 1);

  assert.ok(!voicesOf(hits).has('kick'));
  assert.ok(!slotsOf(hits).has('bass'));
  assert.deepEqual(hits.filter(hit => hit.slot === 'chords').map(hit => hit.steps), [16]);
});

test('a chorus opens with a crash on its first bar only', () => {
  const box = fullBand('yellow', 'chorus');

  const opening = composeBar(box, 8, 0, 1);
  const later = composeBar(box, 9, 1, 1);

  assert.ok(voicesOf(opening).has('crash'));
  assert.ok(!voicesOf(later).has('crash'));
});

test('a swung colour plays its off-beat sixteenths late', () => {
  const style = STYLES.green;

  const onBeat = stepTime(style, 2) - stepTime(style, 0);
  const offBeat = stepTime(style, 1) - stepTime(style, 0);

  assert.ok(offBeat > onBeat / 2);
});

test('a row plays one thing per eighth note, left to right', () => {
  const box = { ...fullBand('yellow'), slots: { beat: 'off', bass: 'off', chords: 'off', tune: 'off', 'thing-1': 'on', 'thing-2': 'off' } as const };
  const cupCupBanana = { ...box, things: { 'thing-1': ['ring', 'ring', 'bounce'] as ThingStep[], 'thing-2': null } };

  const hits = composeBar(cupCupBanana, 0, 0, 1);

  assert.deepEqual(hits.map(hit => hit.step), [0, 2, 4, 6, 8, 10, 12, 14]);
  assert.deepEqual(hits.map(hit => hit.voice), ['ring', 'ring', 'bounce', 'ring', 'ring', 'bounce', 'ring', 'ring']);
});

test('a row of three carries on across the bar line', () => {
  const box = { ...fullBand('yellow'), slots: { beat: 'off', bass: 'off', chords: 'off', tune: 'off', 'thing-1': 'on', 'thing-2': 'off' } as const };
  const cupCupBanana = { ...box, things: { 'thing-1': ['ring', 'ring', 'bounce'] as ThingStep[], 'thing-2': null } };

  const second = composeBar(cupCupBanana, 1, 1, 1);

  assert.deepEqual(second.map(hit => hit.voice).slice(0, 3), ['bounce', 'ring', 'ring']);
});

test('a gap in the row is a rest', () => {
  const box = { ...fullBand('blue'), slots: { beat: 'off', bass: 'off', chords: 'off', tune: 'off', 'thing-1': 'on', 'thing-2': 'off' } as const };
  const withGap = { ...box, things: { 'thing-1': ['thump', 'rest'] as ThingStep[], 'thing-2': null } };

  const hits = composeBar(withGap, 0, 0, 1);

  assert.deepEqual(hits.map(hit => hit.step), [0, 4, 8, 12]);
});
