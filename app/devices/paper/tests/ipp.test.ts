import test from 'node:test';
import assert from 'node:assert/strict';
import { getPrinterAttributes, ippUri, printJob, readResponse, succeeded } from '../server/ipp.ts';
import { A4, chooseResolution, readCapabilities, readState, scanSettings } from '../server/escl.ts';

// A printer's reply, built by hand as RFC 8010 lays it out.
function reply(status: number, attributes: [number, string, string | number][]): Uint8Array {
  const bytes: number[] = [2, 0, status >> 8, status & 0xff, 0, 0, 0, 1, 0x04];
  for (const [tag, name, value] of attributes) {
    const nameBytes = [...new TextEncoder().encode(name)];
    const valueBytes = typeof value === 'number' ? [(value >>> 24) & 0xff, (value >>> 16) & 0xff, (value >>> 8) & 0xff, value & 0xff] : [...new TextEncoder().encode(value)];
    bytes.push(tag, nameBytes.length >> 8, nameBytes.length & 0xff, ...nameBytes, valueBytes.length >> 8, valueBytes.length & 0xff, ...valueBytes);
  }
  bytes.push(0x03);
  return Uint8Array.from(bytes);
}

test('asking a printer how it is names the printer by its ipp address', () => {
  const request = getPrinterAttributes('http://printer.local:631/ipp/print');

  const text = new TextDecoder().decode(request);

  assert.deepEqual([...request.slice(0, 4)], [2, 0, 0x00, 0x0b]);
  assert.match(text, /ipp:\/\/printer\.local:631\/ipp\/print/);
  assert.match(text, /printer-state-reasons/);
  assert.equal(request.at(-1), 0x03);
});

test('a print job carries A4, fit to page, and the page after the attributes', () => {
  const page = Uint8Array.of(0xff, 0xd8, 0xff, 0xe0);

  const request = printJob('http://192.168.1.20:631/ipp/print', 'image/jpeg', page, 'Test page');
  const text = new TextDecoder().decode(request);

  assert.deepEqual([...request.slice(2, 4)], [0x00, 0x02]);
  assert.match(text, /image\/jpeg/);
  assert.match(text, /iso_a4_210x297mm/);
  assert.deepEqual([...request.slice(-4)], [...page]);
});

test('a printer\'s reply reads as its status and attributes, extra values included', () => {
  const bytes = reply(0x0000, [
    [0x23, 'printer-state', 3],
    [0x44, 'printer-state-reasons', 'media-empty-error'],
    [0x44, '', 'toner-low-report'],
    [0x41, 'printer-make-and-model', 'Example Laser 100'],
    [0x31, 'printer-current-time', 'ignored'],
  ]);

  const response = readResponse(bytes);

  assert.ok(succeeded(response));
  assert.deepEqual(response.attributes.get('printer-state'), [3]);
  assert.deepEqual(response.attributes.get('printer-state-reasons'), ['media-empty-error', 'toner-low-report']);
  assert.deepEqual(response.attributes.get('printer-make-and-model'), ['Example Laser 100']);
  assert.equal(response.attributes.has('printer-current-time'), false);
});

test('an error status from the printer is not a success', () => {
  const response = readResponse(reply(0x040a, []));

  assert.equal(succeeded(response), false);
});

test('the ipp address is the http address with the ipp scheme', () => {
  assert.equal(ippUri('http://a.local:631/ipp/print'), 'ipp://a.local:631/ipp/print');
});

test('scan settings ask for one colour JPEG of the glass, no larger than A4 or the glass', () => {
  const xml = scanSettings(300, { width: 2550, height: 3300 });

  assert.match(xml, /<pwg:InputSource>Platen<\/pwg:InputSource>/);
  assert.match(xml, /<pwg:Width>2480<\/pwg:Width>/);
  assert.match(xml, /<pwg:Height>3300<\/pwg:Height>/);
  assert.match(xml, /<scan:XResolution>300<\/scan:XResolution>/);
});

test('a scanner\'s capabilities give its model, glass size, resolutions and formats', () => {
  const xml = `<scan:ScannerCapabilities><pwg:MakeAndModel>Example Scan 5</pwg:MakeAndModel><scan:Platen><scan:PlatenInputCaps>
    <scan:MaxWidth>2550</scan:MaxWidth><scan:MaxHeight>3508</scan:MaxHeight>
    <scan:DiscreteResolution><scan:XResolution>150</scan:XResolution></scan:DiscreteResolution>
    <scan:DiscreteResolution><scan:XResolution>600</scan:XResolution></scan:DiscreteResolution>
    <pwg:DocumentFormat>image/jpeg</pwg:DocumentFormat></scan:PlatenInputCaps></scan:Platen></scan:ScannerCapabilities>`;

  const capabilities = readCapabilities(xml);

  assert.deepEqual(capabilities, { model: 'Example Scan 5', max: { width: 2550, height: 3508 }, resolutions: [150, 600], jpeg: 'jpeg' });
  assert.equal(chooseResolution(capabilities.resolutions), 150);
  assert.equal(chooseResolution([75, 300, 1200]), 300);
  assert.deepEqual(A4, { width: 2480, height: 3508 });
});

test('a scanner\'s state reads whatever its namespace prefix', () => {
  assert.equal(readState('<scan:ScannerStatus><pwg:State>Idle</pwg:State></scan:ScannerStatus>'), 'Idle');
  assert.equal(readState('<ScannerStatus/>'), null);
});
