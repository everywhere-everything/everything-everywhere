import test from 'node:test';
import assert from 'node:assert/strict';
import { certificateUrl, preferredUrl, qrPath } from '../src/qr.ts';

test('a phone address becomes a QR code with its three corner squares', () => {
  const { size, path } = qrPath('https://192.168.1.50:8443/phone/');

  assert.equal(size, 29);
  for (const corner of ['M0 0h1v1h-1z', `M${size - 1} 0h1v1h-1z`, `M0 ${size - 1}h1v1h-1z`]) assert.ok(path.includes(corner));
  assert.equal(path.includes(`M${size - 1} ${size - 1}h1v1h-1z`), false);
});

test('an IPv4 address is preferred over the .local name', () => {
  const urls = ['https://machine-room.local:8443/phone/', 'https://192.168.1.50:8443/phone/'];

  assert.equal(preferredUrl(urls), 'https://192.168.1.50:8443/phone/');
  assert.equal(preferredUrl(urls.slice(0, 1)), urls[0]);
  assert.equal(preferredUrl([]), undefined);
});

test('the certificate download is on the same host, over plain HTTP', () => {
  assert.equal(certificateUrl('https://192.168.1.50:8443/phone/', '8080'), 'http://192.168.1.50:8080/ca.mobileconfig');
  assert.equal(certificateUrl('https://192.168.1.50:8443/phone/', '8080', 'ca.crt'), 'http://192.168.1.50:8080/ca.crt');
});
