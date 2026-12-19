import test from 'node:test';
import assert from 'node:assert/strict';
import { deflateSync } from 'node:zlib';
import { readPng, type Pixels } from '../server/png.ts';
import { compress, pixelPdf, pwgRaster, rasterResolution, rasterType } from '../server/pwg.ts';

// A PNG as a browser writes one: colour with alpha, each row behind its filter byte.
function png(width: number, height: number, rgba: number[], filter = 0): Uint8Array {
  const chunk = (type: string, body: Uint8Array) => {
    const out = Buffer.alloc(12 + body.length);
    out.writeUInt32BE(body.length, 0);
    out.write(type, 4, 'latin1');
    Buffer.from(body).copy(out, 8);
    return out;
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 6, 0, 0, 0], 8);
  const rows: number[] = [];
  for (let y = 0; y < height; y++) {
    const row = rgba.slice(y * width * 4, (y + 1) * width * 4);
    // Filter 1 (sub) stores each byte less the one a pixel to its left.
    rows.push(filter, ...row.map((value, i) => (filter === 1 && i >= 4 ? (value - row[i - 4] + 256) & 0xff : value)));
  }
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', header), chunk('IDAT', deflateSync(Uint8Array.from(rows))), chunk('IEND', new Uint8Array(0))]);
}

// Undoes a line's runs, to check what the printer will read.
function expand(bytes: Uint8Array, unit: number): number[] {
  const out: number[] = [];
  let at = 0;
  while (at < bytes.length) {
    const count = bytes[at++];
    if (count < 128) { const pixel = [...bytes.subarray(at, at + unit)]; at += unit; for (let i = 0; i <= count; i++) out.push(...pixel); }
    else { const n = 257 - count; out.push(...bytes.subarray(at, at + n * unit)); at += n * unit; }
  }
  return out;
}

test('a browser\'s PNG is read with its filters undone and its transparency laid over white', () => {
  const page = png(2, 1, [255, 0, 0, 255, 0, 0, 0, 0], 1);

  const pixels = readPng(page);

  assert.deepEqual(pixels, { width: 2, height: 1, channels: 3, data: Uint8Array.from([255, 0, 0, 255, 255, 255]) });
});

test('a line is compressed into runs and stretches the printer reads back as the same pixels', () => {
  const line = Uint8Array.from([255, 255, 255, 255, 0, 10, 20, 255, 255, 7]);

  const compressed = compress(line, 1);

  assert.deepEqual(expand(compressed, 1), [...line]);
});

test('a long white line takes a few bytes', () => {
  const line = new Uint8Array(4960).fill(255);

  const compressed = compress(line, 1);

  assert.ok(compressed.length < 100);
  assert.deepEqual(expand(compressed, 1), [...line]);
});

test('a page becomes one PWG Raster page at the printer\'s resolution', () => {
  const pixels: Pixels = { width: 2, height: 2, channels: 1, data: Uint8Array.from([0, 255, 255, 255]) };

  const raster = Buffer.from(pwgRaster(pixels, 600, 'sgray_8'));

  assert.equal(raster.toString('latin1', 0, 4), 'RaS2');
  assert.equal(raster.toString('latin1', 4, 13), 'PwgRaster');
  assert.equal(raster.readUInt32BE(4 + 276), 600);
  assert.equal(raster.readUInt32BE(4 + 372), 4960);
  assert.equal(raster.readUInt32BE(4 + 376), 7015);
  assert.equal(raster.readUInt32BE(4 + 400), 18);
  assert.equal(raster.toString('latin1', 4 + 1732, 4 + 1748), 'iso_a4_210x297mm');
});

test('the printer\'s best colour type and a resolution near 300 dpi are chosen', () => {
  assert.equal(rasterType(['sgray_8']), 'sgray_8');
  assert.equal(rasterType(['black_1', 'srgb_8']), 'srgb_8');
  assert.equal(rasterType(['adobe-rgb_16']), undefined);
  assert.equal(rasterResolution([600]), 600);
  assert.equal(rasterResolution([300, 600]), 300);
  assert.equal(rasterResolution([150]), 150);
});

test('a page becomes a one-page PDF for printers that take PDF', () => {
  const pixels: Pixels = { width: 1, height: 1, channels: 3, data: Uint8Array.from([1, 2, 3]) };

  const pdf = Buffer.from(pixelPdf(pixels)).toString('latin1');

  assert.match(pdf, /^%PDF-1.4/);
  assert.match(pdf, /\/ColorSpace \/DeviceRGB/);
  assert.match(pdf, /\/Filter \/FlateDecode/);
});
