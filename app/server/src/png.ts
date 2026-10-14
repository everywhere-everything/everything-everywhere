// Reads the PNG pages the browser draws for the printer, with Node's own zlib: 8 bits a channel, grey or colour,
// with or without transparency, not interlaced. That is what a browser canvas makes.
import { inflateSync } from 'node:zlib';

// Pixels as grey or red-green-blue, one byte a channel, transparency already laid over white paper.
export type Pixels = { width: number; height: number; channels: 1 | 3; data: Uint8Array };

const SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
export const isPng = (bytes: Uint8Array) => SIGNATURE.every((byte, i) => bytes[i] === byte);
// Colour types: 0 grey, 2 colour, 4 grey with alpha, 6 colour with alpha.
const CHANNELS: Record<number, number> = { 0: 1, 2: 3, 4: 2, 6: 4 };
// A page has at most this many pixels: A4 at 600 dots per inch.
const MAX_PIXELS = 4961 * 7016;

export function readPng(bytes: Uint8Array): Pixels {
  if (!isPng(bytes)) throw new Error('Not a PNG');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let at = 8;
  let width = 0, height = 0, colourType = -1;
  const compressed: Uint8Array[] = [];
  while (at + 8 <= bytes.length) {
    const length = view.getUint32(at);
    const type = String.fromCharCode(...bytes.subarray(at + 4, at + 8));
    const body = bytes.subarray(at + 8, at + 8 + length);
    at += 12 + length;
    if (type === 'IHDR') {
      width = view.getUint32(body.byteOffset - bytes.byteOffset);
      height = view.getUint32(body.byteOffset - bytes.byteOffset + 4);
      const [depth, colour, , , interlace] = body.subarray(8, 13);
      if (depth !== 8 || interlace !== 0 || !(colour in CHANNELS)) throw new Error('Only 8-bit, non-interlaced PNGs are read');
      colourType = colour;
    } else if (type === 'IDAT') compressed.push(body);
    else if (type === 'IEND') break;
  }
  if (!width || !height || width * height > MAX_PIXELS || colourType < 0) throw new Error('The PNG has no usable size');
  const raw = inflateSync(Buffer.concat(compressed));
  const inChannels = CHANNELS[colourType];
  const stride = width * inChannels;
  if (raw.length < height * (stride + 1)) throw new Error('The PNG is cut short');
  const rows = unfilter(raw, width, height, inChannels);
  return flatten(rows, width, height, inChannels);
}

// Each row starts with its filter: none, sub, up, average or Paeth (PNG specification, section 9).
function unfilter(raw: Uint8Array, width: number, height: number, channels: number): Uint8Array {
  const stride = width * channels;
  const out = new Uint8Array(height * stride);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    const line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    const row = y * stride;
    for (let x = 0; x < stride; x++) {
      const left = x >= channels ? out[row + x - channels] : 0;
      const up = y > 0 ? out[row - stride + x] : 0;
      const upLeft = y > 0 && x >= channels ? out[row - stride + x - channels] : 0;
      let value = line[x];
      if (filter === 1) value += left;
      else if (filter === 2) value += up;
      else if (filter === 3) value += (left + up) >> 1;
      else if (filter === 4) {
        const p = left + up - upLeft;
        const [pa, pb, pc] = [Math.abs(p - left), Math.abs(p - up), Math.abs(p - upLeft)];
        value += pa <= pb && pa <= pc ? left : pb <= pc ? up : upLeft;
      } else if (filter !== 0) throw new Error('The PNG uses an unknown filter');
      out[row + x] = value & 0xff;
    }
  }
  return out;
}

// Transparency is laid over white, as paper is white.
function flatten(rows: Uint8Array, width: number, height: number, channels: number): Pixels {
  const colour = channels >= 3;
  const outChannels = colour ? 3 : 1;
  const data = new Uint8Array(width * height * outChannels);
  for (let i = 0; i < width * height; i++) {
    const alpha = channels === 2 || channels === 4 ? rows[i * channels + channels - 1] / 255 : 1;
    for (let c = 0; c < outChannels; c++) data[i * outChannels + c] = Math.round(rows[i * channels + c] * alpha + 255 * (1 - alpha));
  }
  return { width, height, channels: outChannels, data };
}
