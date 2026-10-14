// PWG Raster (PWG 5102.4), the page format every IPP Everywhere printer takes: a header per page, then the page's
// lines, each compressed with a line repeat count and runs of pixels. Some printers, like the family's Brother,
// take nothing else. Written from the specification, without third-party code.
import { deflateSync } from 'node:zlib';
import type { Pixels } from './png.ts';

// The colour types Machine Room writes: 8-bit grey (white is 255), 8-bit colour, or 1-bit black (1 is black).
export const RASTER_TYPES = ['srgb_8', 'sgray_8', 'black_1'] as const;
export type RasterType = typeof RASTER_TYPES[number];
const HEADER_BYTES = 1796;
const A4 = { widthMm: 210, heightMm: 297, widthPoints: 595, heightPoints: 842, name: 'iso_a4_210x297mm' };
// PWG's colour spaces, as CUPS numbers them.
const COLOUR_SPACE: Record<RasterType, number> = { srgb_8: 19, sgray_8: 18, black_1: 3 };
// Runs and literal stretches are at most this many pixels, and no line repeats more than this.
const MAX_RUN = 128;
const MAX_REPEAT = 256;

// The best type this printer takes, preferring colour, then grey, then black.
export function rasterType(supported: readonly string[]): RasterType | undefined {
  return RASTER_TYPES.find(type => supported.includes(type));
}

// The resolution closest to 300 dots per inch from above, or the finest below it.
export function rasterResolution(supported: readonly number[]): number | undefined {
  const above = supported.filter(dpi => dpi >= 300).sort((a, b) => a - b);
  return above[0] ?? [...supported].sort((a, b) => b - a)[0];
}

// One A4 page of `pixels`, stretched to fill the page at `dpi`.
export function pwgRaster(pixels: Pixels, dpi: number, type: RasterType): Uint8Array {
  // Rounded down, as CUPS's converter does: 4960 by 7015 for A4 at 600 dots per inch.
  const width = Math.floor((A4.widthMm / 25.4) * dpi);
  const height = Math.floor((A4.heightMm / 25.4) * dpi);
  const unit = type === 'srgb_8' ? 3 : 1;
  const bytesPerLine = type === 'black_1' ? Math.ceil(width / 8) : width * unit;
  const xs = Uint32Array.from({ length: width }, (_, x) => Math.min(pixels.width - 1, Math.floor((x * pixels.width) / width)));
  const parts: Uint8Array[] = [Buffer.from('RaS2', 'latin1'), header(width, height, dpi, type, bytesPerLine)];
  let previous: Uint8Array | undefined;
  let repeats = 0;
  const flush = () => { if (previous) parts.push(Uint8Array.of(repeats), compress(previous, type === 'srgb_8' ? 3 : 1)); };
  for (let y = 0; y < height; y++) {
    const line = scanline(pixels, xs, Math.min(pixels.height - 1, Math.floor((y * pixels.height) / height)), type, bytesPerLine);
    if (previous && repeats < MAX_REPEAT - 1 && sameBytes(line, previous)) { repeats++; continue; }
    flush();
    previous = line;
    repeats = 0;
  }
  flush();
  return Buffer.concat(parts);
}

function header(width: number, height: number, dpi: number, type: RasterType, bytesPerLine: number): Uint8Array {
  const bytes = new Uint8Array(HEADER_BYTES);
  const view = new DataView(bytes.buffer);
  const text = (at: number, value: string) => bytes.set(Buffer.from(value, 'latin1').subarray(0, 63), at);
  const int = (at: number, value: number) => view.setUint32(at, value);
  text(0, 'PwgRaster');
  int(276, dpi); int(280, dpi);
  int(340, 1);
  int(352, A4.widthPoints); int(356, A4.heightPoints);
  int(372, width); int(376, height);
  int(384, type === 'black_1' ? 1 : 8);
  int(388, type === 'srgb_8' ? 24 : type === 'sgray_8' ? 8 : 1);
  int(392, bytesPerLine);
  int(400, COLOUR_SPACE[type]);
  int(420, type === 'srgb_8' ? 3 : 1);
  // Total pages, then the cross-feed and feed transforms, then the image box.
  int(452, 1); int(456, 1); int(460, 1);
  int(472, width); int(476, height);
  text(1732, A4.name);
  return bytes;
}

// One line of the page from the source row, in the raster's colour type.
function scanline(pixels: Pixels, xs: Uint32Array, sourceY: number, type: RasterType, bytesPerLine: number): Uint8Array {
  const line = new Uint8Array(bytesPerLine);
  const row = sourceY * pixels.width;
  for (let x = 0; x < xs.length; x++) {
    const at = (row + xs[x]) * pixels.channels;
    const [r, g, b] = pixels.channels === 3 ? [pixels.data[at], pixels.data[at + 1], pixels.data[at + 2]] : [pixels.data[at], pixels.data[at], pixels.data[at]];
    if (type === 'srgb_8') { line[x * 3] = r; line[x * 3 + 1] = g; line[x * 3 + 2] = b; continue; }
    const grey = Math.round(0.2126 * r + 0.7152 * g + 0.0722 * b);
    if (type === 'sgray_8') line[x] = grey;
    else if (grey < 128) line[x >> 3] |= 0x80 >> (x & 7);
  }
  return line;
}

const sameBytes = (a: Uint8Array, b: Uint8Array) => a.length === b.length && Buffer.compare(a, b) === 0;

// A line as runs: 0 to 127 repeats the next pixel 1 to 128 times; 129 to 255 is followed by 128 down to 2 pixels as
// they are. A single pixel on its own is a run of one.
export function compress(line: Uint8Array, unit: number): Uint8Array {
  const pixels = line.length / unit;
  const out: number[] = [];
  const same = (i: number, j: number) => { for (let c = 0; c < unit; c++) if (line[i * unit + c] !== line[j * unit + c]) return false; return true; };
  const push = (i: number) => { for (let c = 0; c < unit; c++) out.push(line[i * unit + c]); };
  let i = 0;
  while (i < pixels) {
    let run = 1;
    while (i + run < pixels && run < MAX_RUN && same(i, i + run)) run++;
    if (run > 1 || i + 1 >= pixels) {
      out.push(run - 1);
      push(i);
      i += run;
      continue;
    }
    let literal = 1;
    while (i + literal < pixels && literal < MAX_RUN && !(i + literal + 1 < pixels && same(i + literal, i + literal + 1))) literal++;
    if (literal === 1) { out.push(0); push(i); i += 1; continue; }
    out.push(257 - literal);
    for (let k = 0; k < literal; k++) push(i + k);
    i += literal;
  }
  return Uint8Array.from(out);
}

// A one-page A4 PDF showing the pixels across the whole page, for printers that take PDF but not PWG Raster.
export function pixelPdf(pixels: Pixels): Uint8Array {
  const image = deflateSync(pixels.data);
  const content = 'q 595 0 0 842 0 0 cm /Im0 Do Q';
  const parts: Buffer[] = [];
  const offsets: number[] = [];
  let length = 0;
  const add = (part: string | Uint8Array) => { const buffer = typeof part === 'string' ? Buffer.from(part, 'latin1') : Buffer.from(part); parts.push(buffer); length += buffer.length; };
  const object = (n: number, body: string) => { offsets[n] = length; add(`${n} 0 obj\n${body}\nendobj\n`); };
  add('%PDF-1.4\n');
  object(1, '<< /Type /Catalog /Pages 2 0 R >>');
  object(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  object(3, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>');
  offsets[4] = length;
  add(`4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${pixels.width} /Height ${pixels.height} /ColorSpace /${pixels.channels === 3 ? 'DeviceRGB' : 'DeviceGray'} /BitsPerComponent 8 /Filter /FlateDecode /Length ${image.length} >>\nstream\n`);
  add(image);
  add('\nendstream\nendobj\n');
  object(5, `<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
  const xref = length;
  add(`xref\n0 6\n0000000000 65535 f \n${[1, 2, 3, 4, 5].map(n => `${String(offsets[n]).padStart(10, '0')} 00000 n \n`).join('')}`);
  add(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return Buffer.concat(parts);
}
