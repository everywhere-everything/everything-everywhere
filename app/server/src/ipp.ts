// The Internet Printing Protocol's binary messages, written from RFC 8010 (encoding) and RFC 8011 (model), for the
// two operations Machine Room needs: ask a printer how it is, and send it one page. IPP Everywhere (PWG 5100.14)
// printers take these over plain HTTP.

export const OPERATIONS = { 'print-job': 0x0002, 'get-printer-attributes': 0x000b } as const;
const GROUP = { operation: 0x01, job: 0x02, end: 0x03 } as const;
const TAG = {
  integer: 0x21, boolean: 0x22, enum: 0x23, resolution: 0x32, text: 0x41, name: 0x42, keyword: 0x44, uri: 0x45, charset: 0x47, language: 0x48, mimeType: 0x49,
} as const;

type Value = { tag: number; value: string | number };
export type Attribute = { name: string; values: Value[] };

const text = (value: string) => new TextEncoder().encode(value);

function attribute(name: string, values: Value[]): Uint8Array[] {
  // Further values of the same attribute repeat the tag with an empty name.
  return values.flatMap(({ tag, value }, i) => {
    const nameBytes = i === 0 ? text(name) : new Uint8Array(0);
    const valueBytes = typeof value === 'number' ? int32(value) : text(value);
    return [Uint8Array.of(tag), int16(nameBytes.length), nameBytes, int16(valueBytes.length), valueBytes];
  });
}
const int16 = (n: number) => Uint8Array.of((n >> 8) & 0xff, n & 0xff);
const int32 = (n: number) => Uint8Array.of((n >>> 24) & 0xff, (n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff);
const join = (parts: Uint8Array[]): Uint8Array<ArrayBuffer> => {
  const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let at = 0;
  for (const part of parts) { out.set(part, at); at += part.length; }
  return out;
};

// The printer's address as IPP names it: the same place, with the ipp scheme.
export const ippUri = (url: string) => url.replace(/^http:/, 'ipp:');

// What the printer status shows: its state, why, its make and model, what it takes and how full its ink or toner is.
const STATUS_ATTRIBUTES = [
  'printer-state', 'printer-state-reasons', 'printer-make-and-model', 'printer-info', 'document-format-supported',
  'marker-names', 'marker-levels', 'marker-low-levels',
  // For printers that take only PWG Raster: the resolutions and colour types it may come in.
  'pwg-raster-document-resolution-supported', 'pwg-raster-document-type-supported',
];

export function getPrinterAttributes(url: string, requestId = 1): Uint8Array<ArrayBuffer> {
  return join([
    Uint8Array.of(2, 0), int16(OPERATIONS['get-printer-attributes']), int32(requestId),
    Uint8Array.of(GROUP.operation),
    ...attribute('attributes-charset', [{ tag: TAG.charset, value: 'utf-8' }]),
    ...attribute('attributes-natural-language', [{ tag: TAG.language, value: 'en' }]),
    ...attribute('printer-uri', [{ tag: TAG.uri, value: ippUri(url) }]),
    ...attribute('requested-attributes', STATUS_ATTRIBUTES.map(value => ({ tag: TAG.keyword, value }))),
    Uint8Array.of(GROUP.end),
  ]);
}

// One page on A4, scaled to fit, followed by the document itself.
export type DocumentFormat = 'image/jpeg' | 'application/pdf' | 'image/pwg-raster';
export function printJob(url: string, format: DocumentFormat, document: Uint8Array, jobName: string, requestId = 2): Uint8Array<ArrayBuffer> {
  return join([
    Uint8Array.of(2, 0), int16(OPERATIONS['print-job']), int32(requestId),
    Uint8Array.of(GROUP.operation),
    ...attribute('attributes-charset', [{ tag: TAG.charset, value: 'utf-8' }]),
    ...attribute('attributes-natural-language', [{ tag: TAG.language, value: 'en' }]),
    ...attribute('printer-uri', [{ tag: TAG.uri, value: ippUri(url) }]),
    ...attribute('requesting-user-name', [{ tag: TAG.name, value: 'Machine Room' }]),
    ...attribute('job-name', [{ tag: TAG.name, value: jobName.slice(0, 100) }]),
    ...attribute('document-format', [{ tag: TAG.mimeType, value: format }]),
    Uint8Array.of(GROUP.job),
    ...attribute('media', [{ tag: TAG.keyword, value: 'iso_a4_210x297mm' }]),
    ...attribute('print-scaling', [{ tag: TAG.keyword, value: 'fit' }]),
    Uint8Array.of(GROUP.end),
    document,
  ]);
}

export type Response = { status: number; attributes: Map<string, (string | number)[]> };

// Reads a reply: the status code and every attribute by name. A resolution is read as dots per inch across. Values of
// kinds Machine Room does not use (dates, ranges, collections) are skipped by their length, so an unusual printer
// cannot break the reading.
export function readResponse(bytes: Uint8Array): Response {
  if (bytes.length < 9) throw new Error('Not an IPP reply');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const status = view.getUint16(2);
  const attributes = new Map<string, (string | number)[]>();
  const decoder = new TextDecoder();
  let at = 8;
  let current: string | undefined;
  while (at < bytes.length) {
    const tag = bytes[at++];
    if (tag === GROUP.end) break;
    if (tag < 0x10) { current = undefined; continue; }
    if (at + 2 > bytes.length) break;
    const nameLength = view.getUint16(at); at += 2;
    const name = decoder.decode(bytes.subarray(at, at + nameLength)); at += nameLength;
    if (at + 2 > bytes.length) break;
    const valueLength = view.getUint16(at); at += 2;
    const raw = bytes.subarray(at, at + valueLength); at += valueLength;
    // Members of a collection have empty names and belong to it; they are skipped with it.
    if (name) current = name;
    if (!current || tag === 0x34 || tag === 0x37 || tag === 0x4a) continue;
    let value: string | number | undefined;
    if ((tag === TAG.integer || tag === TAG.enum) && valueLength === 4) value = view.getInt32(raw.byteOffset - bytes.byteOffset);
    else if (tag === TAG.boolean && valueLength === 1) value = raw[0];
    else if (tag === TAG.resolution && valueLength === 9) {
      const across = view.getInt32(raw.byteOffset - bytes.byteOffset);
      // Units are 3 for dots per inch and 4 for dots per centimetre.
      value = raw[8] === 4 ? Math.round(across * 2.54) : across;
    }
    else if (tag >= 0x41 && tag <= 0x49) value = decoder.decode(raw);
    if (value === undefined) continue;
    attributes.set(current, [...(attributes.get(current) ?? []), value]);
  }
  return { status, attributes };
}

export const succeeded = (response: Response) => response.status < 0x0100;
