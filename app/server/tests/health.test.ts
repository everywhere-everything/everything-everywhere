import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { parseBand, parsePmic, parseThrottled, parseWireless, readHealth } from '../src/health.ts';

const WIRELESS = `Inter-| sta-|   Quality        |   Discarded packets               | Missed | WE
 face | tus | link level noise |  nwid  crypt   frag  retry   misc | beacon | 22
 wlan0: 0000   54.  -56.  -256        0      0      0      0     12        0
`;

async function fakeRoot(files: Record<string, string>) {
  const root = await mkdtemp(path.join(tmpdir(), 'machine-room-health-'));
  for (const [file, content] of Object.entries(files)) {
    await mkdir(path.dirname(path.join(root, file)), { recursive: true });
    await writeFile(path.join(root, file), content);
  }
  return root;
}

test('a healthy Pi reports no throttling', () => {
  const throttle = parseThrottled('0\n');

  assert.deepEqual(throttle, { now: [], sinceBoot: [] });
});

test('under-voltage now and throttling since boot are told apart', () => {
  const throttle = parseThrottled('40001');

  assert.deepEqual(throttle, { now: ['under-voltage'], sinceBoot: ['throttled'] });
});

test('the Wi-Fi signal comes from the first wireless device', () => {
  const wifi = parseWireless(WIRELESS);

  assert.deepEqual(wifi, { device: 'wlan0', signalDbm: -56, band: null });
});

test('Pi sensors are read when present', async () => {
  const root = await fakeRoot({
    'sys/class/thermal/thermal_zone0/temp': '52150\n',
    'sys/devices/platform/soc/soc:firmware/get_throttled': '50000\n',
    'proc/net/wireless': WIRELESS,
    'sys/class/hwmon/hwmon0/name': 'cpu_thermal\n',
    'sys/class/hwmon/hwmon3/name': 'pwmfan\n',
    'sys/class/hwmon/hwmon3/fan1_input': '4116\n',
    'sys/class/hwmon/hwmon3/pwm1': '102\n',
  });

  const health = await readHealth(root, '20261012T120000Z-1');

  assert.equal(health.temperatureC, 52.2);
  assert.deepEqual(health.throttle, { now: [], sinceBoot: ['under-voltage', 'throttled'] });
  assert.deepEqual(health.wifi, { device: 'wlan0', signalDbm: -56, band: null });
  assert.deepEqual(health.fan, { rpm: 4116, percent: 40 });
  assert.equal(health.release, '20261012T120000Z-1');
  await rm(root, { recursive: true });
});

test('missing sensors are reported as unknown rather than failing', async () => {
  const root = await fakeRoot({});

  const health = await readHealth(root, null);

  assert.equal(health.temperatureC, null);
  assert.equal(health.throttle, null);
  assert.equal(health.wifi, null);
  assert.equal(health.fan, null);
  await rm(root, { recursive: true });
});

test('the frequency from the helper tells the Wi-Fi band', () => {
  const bands = [parseBand('freq: 2437.0'), parseBand('freq: 5180.0'), parseBand('freq: 5955'), parseBand('Not connected.'), parseBand('')];

  assert.deepEqual(bands, ['2.4 GHz', '5 GHz', '6 GHz', null, null]);
});

test('the power draw is each rail\'s current times its voltage, with the supply voltage beside it', () => {
  const output = [
    '  VDD_CORE_A current(7)=3.00000000A', '    0V8_SW_A current(6)=0.50000000A',
    '  VDD_CORE_V volt(15)=0.90000000V', '    0V8_SW_V volt(14)=0.80000000V', '     EXT5V_V volt(24)=5.06386000V',
  ].join('\n');

  const power = parsePmic(output);

  assert.deepEqual(power, { watts: 3.1, supplyVolts: 5.06386 });
});

test('a Pi without the power chip has no power draw', () => {
  const power = parsePmic('error=1 error_msg="Command not registered"');

  assert.equal(power, null);
});
