import test from 'node:test';
import assert from 'node:assert/strict';
import { deviceUrl, isHomeHost, printerNotes, printerState, readFound } from '../paper.ts';

test('only home addresses are allowed for a printer or scanner', () => {
  assert.ok(isHomeHost('192.168.1.20'));
  assert.ok(isHomeHost('10.0.0.7'));
  assert.ok(isHomeHost('172.20.1.1'));
  assert.ok(isHomeHost('brother-hl.local'));
  assert.equal(isHomeHost('8.8.8.8'), false);
  assert.equal(isHomeHost('printer.example.com'), false);
  assert.equal(isHomeHost('172.32.0.1'), false);
});

test('a typed address becomes the device\'s full address with its usual port and path', () => {
  assert.equal(deviceUrl('printer', '192.168.1.20'), 'http://192.168.1.20:631/ipp/print');
  assert.equal(deviceUrl('scanner', 'scanner.local'), 'http://scanner.local:80/eSCL');
  assert.equal(deviceUrl('printer', 'ipp://192.168.1.20/ipp/print/'), 'http://192.168.1.20:631/ipp/print');
  assert.equal(deviceUrl('scanner', 'http://10.0.0.5:8080/eSCL'), 'http://10.0.0.5:8080/eSCL');
});

test('an address outside the home, with a login, or not http is refused', () => {
  assert.equal(deviceUrl('printer', 'example.com'), undefined);
  assert.equal(deviceUrl('printer', 'https://192.168.1.20'), undefined);
  assert.equal(deviceUrl('printer', 'http://user:pass@192.168.1.20'), undefined);
  assert.equal(deviceUrl('printer', ''), undefined);
});

test('the Bonjour list gives each printer and scanner once, by its model, at its address', () => {
  const output = [
    '+;wlan0;IPv4;Example\\032Laser;_ipp._tcp;local',
    '=;wlan0;IPv4;Example\\032Laser;_ipp._tcp;local;laser.local;192.168.1.20;631;"txtvers=1" "rp=ipp/print" "ty=Example Laser 100"',
    '=;wlan0;IPv6;Example\\032Laser;_ipp._tcp;local;laser.local;fe80::1;631;"rp=ipp/print"',
    '=;wlan0;IPv4;Example\\032Laser;_uscan._tcp;local;laser.local;192.168.1.20;80;"rs=eSCL" "ty=Example Laser 100"',
    '=;wlan0;IPv4;Far\\032Away;_ipp._tcp;local;far.local;8.8.8.8;631;"rp=ipp/print"',
  ].join('\n');

  const found = readFound(output);

  assert.deepEqual(found, [
    { kind: 'printer', name: 'Example Laser 100', url: 'http://192.168.1.20:631/ipp/print' },
    { kind: 'scanner', name: 'Example Laser 100', url: 'http://192.168.1.20:80/eSCL' },
  ]);
});

test('a printer\'s reasons read as words for the parent, and errors need attention', () => {
  const reasons = ['media-empty-error', 'toner-low-report', 'none', 'toner-low-warning'];

  assert.deepEqual(printerNotes(reasons), ['out of paper', 'toner low']);
  assert.equal(printerState(3, reasons), 'needs-attention');
  assert.equal(printerState(4, ['none']), 'busy');
  assert.equal(printerState(3, ['none']), 'ready');
  assert.equal(printerState(5, []), 'needs-attention');
});

test('a printer is found whether avahi gives its type as is or by name', () => {
  const output = '=;wlan0;IPv4;Brother\\032HL-L2400DWE;Internet Printer;local;BRW0000.local;192.168.1.81;631;"rp=ipp/print" "ty=Brother HL-L2400DWE"';

  const found = readFound(output);

  assert.deepEqual(found, [{ kind: 'printer', name: 'Brother HL-L2400DWE', url: 'http://192.168.1.81:631/ipp/print' }]);
});
