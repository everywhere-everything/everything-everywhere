import test from 'node:test';
import assert from 'node:assert/strict';
import { cutOutPaper, encodeWav, familyFileKind, looksRight, nextTake, takeListing } from '../family-art.ts';

const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

test('only the names the games use may be stored', () => {
  const names = ['player.png', 'sounds/jump-3.ogg', 'sounds/win-1.wav', '../machine-room.db', 'sounds/../player.png', 'sounds/sing-1.ogg', 'sounds/jump-0.ogg', 'notes.txt'];

  const kinds = names.map(familyFileKind);

  assert.deepEqual(kinds, ['picture', 'take', 'take', undefined, undefined, undefined, undefined, undefined]);
});

test('a file must start the way its kind of file does', () => {
  const png = new Uint8Array([...PNG, 0, 0]);
  const wav = encodeWav(new Float32Array([0, 0.5, -0.5]), 22050);

  const checks = [looksRight('player.png', png), looksRight('player.png', wav), looksRight('sounds/jump-1.wav', wav), looksRight('sounds/jump-1.ogg', wav)];

  assert.deepEqual(checks, [true, false, true, false]);
});

test('takes are listed by cue in number order, and a new take gets the next free number', () => {
  const files = ['sounds/jump-10.ogg', 'sounds/jump-2.wav', 'sounds/fall-1.ogg', 'player.png'].map(name => ({ name, bytes: 1 }));

  const listing = takeListing(files);
  const next = nextTake(files, 'jump', 'wav');

  assert.deepEqual(listing, { jump: ['/family-art/sounds/jump-2.wav', '/family-art/sounds/jump-10.ogg'], fall: ['/family-art/sounds/fall-1.ogg'] });
  assert.equal(next, 'sounds/jump-1.wav');
});

test('white paper turns transparent and coloured or dark lines stay', () => {
  const pixels = new Uint8ClampedArray([250, 248, 245, 255, 30, 30, 30, 255, 240, 200, 40, 255]);

  cutOutPaper(pixels);

  assert.deepEqual([pixels[3], pixels[7], pixels[11]], [0, 255, 255]);
});
