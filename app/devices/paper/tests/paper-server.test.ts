import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createPaper, jpegPdf, jpegSize } from '../server/paper.ts';
import { openFamilyArt } from '../../../server/src/family-art.ts';

const JPEG = Uint8Array.of(0xff, 0xd8, 0xff, 0xc0, 0x00, 0x11, 0x08, 0x06, 0xda, 0x04, 0xd8, 0x03, 0x01, 0x22, 0x00, 0x02, 0x11, 0x01, 0x03, 0x11, 0x01, 0xff, 0xd9);

// An IPP reply with integer and keyword attributes, as a printer sends it.
function ippReply(status: number, attributes: [number, string, string | number][] = []): Uint8Array<ArrayBuffer> {
  const bytes: number[] = [2, 0, status >> 8, status & 0xff, 0, 0, 0, 1, 0x04];
  for (const [tag, name, value] of attributes) {
    const n = [...new TextEncoder().encode(name)];
    const v = typeof value === 'number' ? [0, 0, 0, value] : [...new TextEncoder().encode(value)];
    bytes.push(tag, 0, n.length, ...n, 0, v.length, ...v);
  }
  return Uint8Array.from([...bytes, 0x03]);
}

// A pretend printer and scanner on the home network. `formats` is what the printer takes; the scanner is busy
// for `warmUp` asks before the page is ready. Every request is noted in `asked`.
function pretendDevices({ formats = ['image/jpeg'], reasons = ['none'], warmUp = 1 } = {}) {
  const asked: { url: string; method: string; body?: Uint8Array }[] = [];
  let waits = warmUp;
  const fetcher = (async (input: string | URL, init: RequestInit = {}) => {
    const url = String(input), method = init.method ?? 'GET';
    const body = init.body instanceof Uint8Array ? init.body : undefined;
    asked.push({ url, method, body });
    if (url.endsWith('/ipp/print')) {
      if (body?.[3] === 0x0b) return new Response(ippReply(0, [[0x23, 'printer-state', 3], ...reasons.map((reason, i) => [0x44, i ? '' : 'printer-state-reasons', reason] as [number, string, string]), ...formats.map((format, i) => [0x49, i ? '' : 'document-format-supported', format] as [number, string, string])]));
      return new Response(ippReply(0));
    }
    if (url.endsWith('/ScannerCapabilities')) return new Response('<scan:Platen><scan:MaxWidth>2480</scan:MaxWidth><scan:MaxHeight>3508</scan:MaxHeight><scan:XResolution>300</scan:XResolution><pwg:DocumentFormat>image/jpeg</pwg:DocumentFormat></scan:Platen>');
    if (url.endsWith('/ScannerStatus')) return new Response('<pwg:State>Idle</pwg:State>');
    if (url.endsWith('/ScanJobs') && method === 'POST') return new Response(null, { status: 201, headers: { Location: '/eSCL/ScanJobs/42' } });
    if (url.endsWith('/ScanJobs/42/NextDocument')) return waits-- > 0 ? new Response(null, { status: 503 }) : new Response(JPEG);
    return new Response(null, { status: 404 });
  }) as typeof fetch;
  return { fetcher, asked };
}

function paperWith(fetcher: typeof fetch, familyArt?: ReturnType<typeof openFamilyArt>) {
  const notes: string[] = [];
  const paper = createPaper({ fetcher, familyArt, onChange: () => {}, note: entry => notes.push(entry.message), everyMs: 60_000, scanPollMs: 1 });
  return { paper, notes };
}

test('a chosen printer is asked how it is, and an empty tray needs the parent', async () => {
  const { fetcher } = pretendDevices({ reasons: ['media-empty-error'] });
  const { paper } = paperWith(fetcher);

  paper.choose('printer', '192.168.1.20', 'Example Laser');
  await paper.check();

  assert.deepEqual(paper.status().printer, { url: 'http://192.168.1.20:631/ipp/print', name: 'Example Laser', state: 'needs-attention', notes: ['out of paper'] });
  paper.stop();
});

test('a page goes to the printer as JPEG when it takes JPEG', async () => {
  const { fetcher, asked } = pretendDevices();
  const { paper, notes } = paperWith(fetcher);
  paper.choose('printer', 'laser.local', 'Laser');

  const printed = await paper.print(JPEG, 'Test page');

  assert.deepEqual(printed, { ok: true });
  const job = asked.find(item => item.body?.[3] === 0x02)!;
  assert.match(new TextDecoder().decode(job.body), /image\/jpeg/);
  assert.ok(notes.includes('Printed: Test page'));
  paper.stop();
});

test('a printer that only takes PDF gets the page wrapped in a one-page PDF', async () => {
  const { fetcher, asked } = pretendDevices({ formats: ['application/pdf'] });
  const { paper } = paperWith(fetcher);
  paper.choose('printer', '10.0.0.9', 'Inkjet');

  await paper.print(JPEG, 'Card sheet');

  const job = new TextDecoder('latin1').decode(asked.find(item => item.body?.[3] === 0x02)!.body);
  assert.match(job, /application\/pdf/);
  assert.match(job, /%PDF-1\.4[\s\S]*\/DCTDecode[\s\S]*%%EOF/);
  paper.stop();
});

test('without a printer, printing says so and sends nothing', async () => {
  const { fetcher, asked } = pretendDevices();
  const { paper } = paperWith(fetcher);

  const printed = await paper.print(JPEG, 'Test page');

  assert.equal(printed.ok, false);
  assert.equal(asked.length, 0);
  paper.stop();
});

test('an address outside the home is refused and nothing is asked', async () => {
  const { fetcher, asked } = pretendDevices();
  const { paper } = paperWith(fetcher);

  const chosen = paper.choose('printer', 'printer.example.com', 'Somewhere');

  assert.equal(chosen, false);
  assert.equal(paper.status().printer, null);
  assert.equal(asked.length, 0);
  paper.stop();
});

test('a scan waits for the scanner, then waits for the parent, and is kept as family art', async () => {
  const folder = await mkdtemp(path.join(tmpdir(), 'paper-'));
  const familyArt = openFamilyArt(folder);
  const { fetcher } = pretendDevices({ warmUp: 2 });
  const { paper } = paperWith(fetcher, familyArt);
  paper.choose('scanner', 'scanner.local', 'Scanner');

  await paper.scan();
  const waiting = paper.status().scan;
  const kept = await paper.keep();

  assert.equal(waiting, 'ready');
  assert.equal(kept, 'scans/scan-1.jpg');
  assert.deepEqual(await familyArt.list(), [{ name: 'scans/scan-1.jpg', bytes: JPEG.length }]);
  assert.equal(paper.pending(), undefined);
  paper.stop();
  await rm(folder, { recursive: true });
});

test('a discarded scan is forgotten', async () => {
  const { fetcher } = pretendDevices({ warmUp: 0 });
  const { paper } = paperWith(fetcher);
  paper.choose('scanner', 'scanner.local', 'Scanner');
  await paper.scan();

  paper.discard();

  assert.equal(paper.pending(), undefined);
  assert.equal(paper.status().scan, 'idle');
  paper.stop();
});

test('a JPEG\'s size is read from its frame, and the PDF shows it across A4', () => {
  const size = jpegSize(JPEG);

  const pdf = new TextDecoder('latin1').decode(jpegPdf(JPEG));

  assert.deepEqual(size, { width: 1240, height: 1754 });
  assert.match(pdf, /\/Width 1240 \/Height 1754/);
  assert.match(pdf, /\/MediaBox \[0 0 595 842\]/);
});

test('the Pi prints a page posted to it on the chosen printer, and refuses what is not a JPEG', async () => {
  const { startServer } = await import('../../../server/src/server.ts');
  const { openStore } = await import('../../../server/src/store.ts');
  const { fetcher, asked } = pretendDevices();
  const store = openStore(':memory:');
  store.set('paper', { printer: { url: 'http://192.168.1.20:631/ipp/print', name: 'Example Laser' }, scanner: null });
  const running = await startServer({ dist: 'dist', port: 0, store, paperFetch: fetcher });
  const address = `http://127.0.0.1:${running.port}/paper/print?name=Card%20sheet`;

  const printed = await fetch(address, { method: 'POST', body: JPEG });
  const refused = await fetch(address, { method: 'POST', body: Uint8Array.of(1, 2, 3) });
  await running.close();

  assert.equal(printed.status, 200);
  assert.equal(refused.status, 400);
  assert.ok(asked.some(item => item.body?.[3] === 0x02 && new TextDecoder().decode(item.body).includes('Card sheet')));
});

function pretendHelper(reply: { ok: boolean; output: string }) {
  return { available: async () => true, run: async () => reply };
}

test('a search on a Pi without avahi-browse says why it cannot look', async () => {
  const paper = createPaper({ helper: pretendHelper({ ok: false, output: "avahi-browse: [Errno 2] No such file or directory: 'avahi-browse'" }), onChange: () => {}, note: () => {} });

  await paper.find();

  assert.equal(paper.status().finding, 'failed');
  assert.match(paper.status().findProblem ?? '', /avahi-browse/);
  paper.stop();
});

test('a search that finds nothing says so, and one that finds a printer lists it', async () => {
  const empty = createPaper({ helper: pretendHelper({ ok: true, output: '' }), onChange: () => {}, note: () => {} });
  const found = createPaper({ helper: pretendHelper({ ok: true, output: '=;wlan0;IPv4;Laser;_ipp._tcp;local;laser.local;192.168.1.20;631;"rp=ipp/print"' }), onChange: () => {}, note: () => {} });

  await empty.find();
  await found.find();

  assert.equal(empty.status().finding, 'none-found');
  assert.equal(found.status().finding, 'found');
  assert.equal(found.status().found.length, 1);
  empty.stop();
  found.stop();
});

// A printer like the family's Brother: PWG Raster only, at 600 dots per inch in 8-bit grey.
function rasterOnlyPrinter() {
  const jobs: Uint8Array[] = [];
  const name = new TextEncoder().encode('pwg-raster-document-resolution-supported');
  // A resolution value: dots across and down (600 each) and the unit, 3 for dots per inch.
  const resolution = [0x32, 0, name.length, ...name, 0, 9, 0, 0, 2, 0x58, 0, 0, 2, 0x58, 3];
  const fetcher = (async (_input: string | URL, init: RequestInit = {}) => {
    const body = init.body as Uint8Array;
    if (body[3] === 0x0b) {
      const reply = ippReply(0, [[0x23, 'printer-state', 3], [0x49, 'document-format-supported', 'image/urf'], [0x49, '', 'image/pwg-raster'], [0x44, 'pwg-raster-document-type-supported', 'sgray_8']]);
      return new Response(Uint8Array.from([...reply.subarray(0, -1), ...resolution, 0x03]));
    }
    jobs.push(body);
    return new Response(ippReply(0));
  }) as typeof fetch;
  return { fetcher, jobs };
}

test('a printer that takes only PWG Raster gets the PNG page as 600 dpi grey raster', async () => {
  const { fetcher, jobs } = rasterOnlyPrinter();
  const paper = createPaper({ fetcher, onChange: () => {}, note: () => {} });
  paper.choose('printer', '192.168.1.81', 'Brother');
  const page = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

  const printed = await paper.print(page, 'Test page');

  assert.deepEqual(printed, { ok: true });
  const job = Buffer.from(jobs[0]);
  assert.ok(job.includes('image/pwg-raster'));
  const raster = job.indexOf('RaS2');
  assert.equal(job.readUInt32BE(raster + 4 + 276), 600);
  assert.equal(job.readUInt32BE(raster + 4 + 400), 18);
  paper.stop();
});
