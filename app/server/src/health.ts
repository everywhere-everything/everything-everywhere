import { readdir, readFile, statfs } from 'node:fs/promises';
import { cpus, freemem, loadavg, totalmem, uptime } from 'node:os';
import path from 'node:path';
import type { Health, ThrottleFlag, WifiBand } from '#shared/protocol.ts';

// Bit positions from the Raspberry Pi firmware's get_throttled; the same flags shifted by 16 mean "since boot".
const FLAGS: [number, ThrottleFlag][] = [[0, 'under-voltage'], [1, 'frequency-capped'], [2, 'throttled'], [3, 'soft-temperature-limit']];

export function parseThrottled(text: string): Health['throttle'] {
  const value = Number.parseInt(text.trim(), 16);
  if (!Number.isFinite(value)) return null;
  const set = (shift: number) => FLAGS.filter(([bit]) => value & (1 << (bit + shift))).map(([, flag]) => flag);
  return { now: set(0), sinceBoot: set(16) };
}

// /proc/net/wireless: two header lines, then "wlan0: 0000   54.  -56.  -256 ...".
export function parseWireless(text: string): Health['wifi'] {
  for (const line of text.split('\n').slice(2)) {
    const match = line.match(/^\s*([^:\s]+):\s+\S+\s+\S+\s+(-?\d+)/);
    if (match) return { device: match[1], signalDbm: Number(match[2]), band: null };
  }
  return null;
}

// The helper's `wifi` answer, "freq: 5180.0", to the band it is in.
export function parseBand(text: string): WifiBand | null {
  const mhz = Number(/freq:\s*([\d.]+)/.exec(text)?.[1]);
  if (!mhz) return null;
  return mhz < 3000 ? '2.4 GHz' : mhz < 5925 ? '5 GHz' : '6 GHz';
}

// `vcgencmd pmic_read_adc` from the helper: "VDD_CORE_A current(7)=3.85776000A" and "VDD_CORE_V volt(15)=0.90766700V"
// for each rail, and "EXT5V_V volt(24)=5.06386000V" for the supply. Watts are each rail's current times its voltage.
export function parsePmic(text: string): Health['power'] {
  const amps = new Map<string, number>();
  const volts = new Map<string, number>();
  for (const match of text.matchAll(/(\S+)_([AV]) \w+\(\d+\)=([\d.]+)[AV]/g)) {
    (match[2] === 'A' ? amps : volts).set(match[1], Number(match[3]));
  }
  if (!amps.size) return null;
  const watts = [...amps].reduce((sum, [rail, current]) => sum + current * (volts.get(rail) ?? 0), 0);
  return { watts: Math.round(watts * 10) / 10, supplyVolts: volts.get('EXT5V') ?? null };
}

async function read(file: string): Promise<string | null> {
  try { return await readFile(file, 'utf8'); } catch { return null; }
}

// The Pi 5's fan shows up as the hwmon device named "pwmfan"; its number changes with what else is plugged in.
async function readFan(root: string): Promise<Health['fan']> {
  const hwmon = path.join(root, 'sys/class/hwmon');
  let entries: string[];
  try { entries = await readdir(hwmon); } catch { return null; }
  for (const entry of entries) {
    if ((await read(path.join(hwmon, entry, 'name')))?.trim() !== 'pwmfan') continue;
    const rpm = Number(await read(path.join(hwmon, entry, 'fan1_input')));
    const pwm = Number(await read(path.join(hwmon, entry, 'pwm1')));
    return { rpm: Number.isFinite(rpm) ? rpm : 0, percent: Number.isFinite(pwm) ? Math.round(pwm / 2.55) : 0 };
  }
  return null;
}

// Paths are read under `root` so tests can supply a fake /sys and /proc. Anything missing (as on a Mac) is null.
export async function readHealth(root = '/', release = process.env.RELEASE ?? null): Promise<Health> {
  const at = (file: string) => path.join(root, file);
  const temperature = await read(at('sys/class/thermal/thermal_zone0/temp'));
  const throttled = await read(at('sys/devices/platform/soc/soc:firmware/get_throttled'));
  const wireless = await read(at('proc/net/wireless'));
  let disk: Health['disk'] = null;
  try {
    const stats = await statfs(root);
    disk = { totalBytes: stats.blocks * stats.bsize, freeBytes: stats.bavail * stats.bsize };
  } catch { /* no filesystem stats on this platform */ }
  return {
    release,
    uptimeSeconds: Math.round(uptime()),
    serverUptimeSeconds: Math.round(process.uptime()),
    load: loadavg().map(value => Math.round(value * 100) / 100),
    cpus: cpus().length,
    memory: { totalBytes: totalmem(), availableBytes: freemem() },
    disk,
    temperatureC: temperature === null ? null : Math.round(Number(temperature) / 100) / 10,
    fan: await readFan(root),
    power: null,
    throttle: throttled === null ? null : parseThrottled(throttled),
    wifi: wireless === null ? null : parseWireless(wireless),
  };
}
