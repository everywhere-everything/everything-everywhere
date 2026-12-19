// The family's printer and scanner, reached over the home network from the server: IPP Everywhere to print
// (app/devices/paper/server/ipp.ts) and eSCL to scan (app/devices/paper/server/escl.ts). Found through the Pi helper's Bonjour browse,
// or by the address a parent types. Without either, nothing here does anything and the games play as before.
import { getPrinterAttributes, printJob, readResponse, succeeded, type DocumentFormat } from './ipp.ts';
import { chooseResolution, readCapabilities, readState, scanSettings, type Capabilities } from './escl.ts';
import { nextScan } from '#shared/family-art.ts';
import { deviceUrl, findProblem, printerNotes, printerState, readFound, NO_PAPER, MAX_PAGE_BYTES, type PaperDevice, type PaperKind, type PaperStatus } from '../paper.ts';
import type { ActivityKind } from '#shared/protocol.ts';
import type { FamilyArt } from '../../../server/src/family-art.ts';
import type { Helper } from '../../../server/src/helper.ts';
import { isPng, readPng, type Pixels } from './png.ts';
import { pixelPdf, pwgRaster, rasterResolution, rasterType } from './pwg.ts';
import type { Store } from '../../../server/src/store.ts';

export type Printed = { ok: true } | { ok: false; reason: string };
export type Paper = {
  status: () => PaperStatus;
  // Set or forget (null) the printer and the scanner by address. False when an address is not a home address.
  choose: (kind: PaperKind, url: string | null, name?: string) => boolean;
  find: () => Promise<void>;
  check: () => Promise<void>;
  print: (page: Uint8Array, jobName: string) => Promise<Printed>;
  scan: () => Promise<void>;
  // The scan waiting for the parent to keep or discard it; it is only in memory until kept.
  pending: () => Uint8Array | undefined;
  keep: () => Promise<string | undefined>;
  discard: () => void;
  stop: () => void;
};

type Options = {
  store?: Store; helper?: Helper; familyArt?: FamilyArt;
  // Tests pass a pretend printer and scanner.
  fetcher?: typeof fetch;
  onChange: () => void;
  note: (entry: { kind: ActivityKind; message: string }) => void;
  everyMs?: number;
  // How long to wait for a scanner to finish a page, and between asks.
  scanWaitMs?: number; scanPollMs?: number;
};

const TIMEOUT_MS = 6000;

export function createPaper({ store, helper, familyArt, fetcher = fetch, onChange, note, everyMs = 30_000, scanWaitMs = 90_000, scanPollMs = 1000 }: Options): Paper {
  let status: PaperStatus = structuredClone(NO_PAPER);
  let formats: string[] = [];
  // What a PWG Raster page may be for this printer: its resolutions in dots per inch and its colour types.
  let raster: { resolutions: number[]; types: string[] } = { resolutions: [], types: [] };
  let capabilities: Capabilities | undefined;
  let scanned: Uint8Array | undefined;
  const saved = store?.get('paper');
  const restore = (kind: PaperKind, item: { url: string; name: string } | null | undefined): PaperDevice | null => {
    const url = item && deviceUrl(kind, item.url);
    return url ? { url, name: String(item.name).slice(0, 80) || kind, state: 'unreachable', notes: [] } : null;
  };
  status.printer = restore('printer', saved?.printer);
  status.scanner = restore('scanner', saved?.scanner);

  const changed = (next: Partial<PaperStatus>) => { status = { ...status, ...next }; onChange(); };
  const save = () => store?.set('paper', {
    printer: status.printer && { url: status.printer.url, name: status.printer.name },
    scanner: status.scanner && { url: status.scanner.url, name: status.scanner.name },
  });
  const ask = (url: string, init: RequestInit = {}) => fetcher(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) });
  const ipp = async (url: string, body: Uint8Array<ArrayBuffer>) => {
    const response = await ask(url, { method: 'POST', headers: { 'Content-Type': 'application/ipp' }, body });
    if (!response.ok) throw new Error(`the printer answered ${response.status}`);
    return readResponse(new Uint8Array(await response.arrayBuffer()));
  };

  async function checkPrinter(printer: PaperDevice): Promise<PaperDevice> {
    try {
      const reply = await ipp(printer.url, getPrinterAttributes(printer.url));
      if (!succeeded(reply)) return { ...printer, state: 'unreachable', notes: ['it did not accept the question'] };
      const reasons = (reply.attributes.get('printer-state-reasons') ?? []).map(String);
      formats = (reply.attributes.get('document-format-supported') ?? []).map(String);
      raster = {
        resolutions: (reply.attributes.get('pwg-raster-document-resolution-supported') ?? []).map(Number).filter(dpi => dpi > 0),
        types: (reply.attributes.get('pwg-raster-document-type-supported') ?? []).map(String),
      };
      const state = printerState(Number(reply.attributes.get('printer-state')?.[0]), reasons);
      return { ...printer, state, notes: printerNotes(reasons) };
    } catch {
      return { ...printer, state: 'unreachable', notes: [] };
    }
  }

  async function checkScanner(scanner: PaperDevice): Promise<PaperDevice> {
    try {
      capabilities ??= readCapabilities(await (await ask(`${scanner.url}/ScannerCapabilities`)).text());
      const state = readState(await (await ask(`${scanner.url}/ScannerStatus`)).text());
      return { ...scanner, state: state === 'Idle' ? 'ready' : state === 'Processing' ? 'busy' : 'needs-attention', notes: state === 'Stopped' ? ['stopped'] : [] };
    } catch {
      capabilities = undefined;
      return { ...scanner, state: 'unreachable', notes: [] };
    }
  }

  async function check() {
    const [printer, scanner] = await Promise.all([
      status.printer && checkPrinter(status.printer),
      status.scanner && checkScanner(status.scanner),
    ]);
    // A device forgotten or changed while it was being asked keeps its newer setting.
    changed({
      printer: printer && status.printer?.url === printer.url ? printer : status.printer,
      scanner: scanner && status.scanner?.url === scanner.url ? scanner : status.scanner,
    });
  }

  type Prepared = { format: DocumentFormat; document: Uint8Array } | { reason: string };
  // A JPEG goes as it is, or wrapped in a PDF for a printer that takes PDF but not JPEG.
  function fromJpeg(page: Uint8Array): Prepared {
    if (formats.includes('image/jpeg')) return { format: 'image/jpeg', document: page };
    if (formats.includes('application/pdf')) return { format: 'application/pdf', document: jpegPdf(page) };
    return { reason: 'The printer takes neither JPEG nor PDF.' };
  }
  // A PNG becomes PWG Raster, which every IPP Everywhere printer takes, or else a PDF.
  function fromPng(page: Uint8Array): Prepared {
    let pixels: Pixels;
    try { pixels = readPng(page); } catch (caught) { return { reason: `The page could not be read: ${caught instanceof Error ? caught.message : 'not a PNG'}` }; }
    const type = rasterType(raster.types);
    const dpi = rasterResolution(raster.resolutions);
    if (formats.includes('image/pwg-raster') && type && dpi) return { format: 'image/pwg-raster', document: pwgRaster(pixels, dpi, type) };
    if (formats.includes('application/pdf')) return { format: 'application/pdf', document: pixelPdf(pixels) };
    return { reason: 'The printer takes neither PWG Raster nor PDF.' };
  }

  const timer = setInterval(() => { if (status.printer || status.scanner) void check(); }, everyMs);
  timer.unref?.();

  return {
    status: () => status,
    choose(kind, url, name) {
      const checked = url === null ? null : deviceUrl(kind, url);
      if (checked === undefined) return false;
      const device: PaperDevice | null = checked ? { url: checked, name: (name ?? '').slice(0, 80) || new URL(checked).hostname, state: 'unreachable', notes: [] } : null;
      if (kind === 'printer') { formats = []; raster = { resolutions: [], types: [] }; changed({ printer: device }); } else { capabilities = undefined; changed({ scanner: device }); }
      save();
      note({ kind: 'setup', message: device ? `${kind === 'printer' ? 'Printer' : 'Scanner'} chosen: ${device.name}` : `${kind === 'printer' ? 'Printer' : 'Scanner'} forgotten` });
      void check();
      return true;
    },
    async find() {
      if (!helper || !(await helper.available())) return changed({ finding: 'no-helper', findProblem: null });
      changed({ finding: 'finding', findProblem: null });
      const reply = await helper.run('paper-devices');
      // avahi-browse ends with an error when one of the two kinds is absent, yet still lists the other.
      const found = readFound(reply.output);
      if (!reply.ok && !found.length) return changed({ finding: 'failed', found: [], findProblem: findProblem(reply.output) });
      changed({ finding: found.length ? 'found' : 'none-found', found });
    },
    check,
    async print(page, jobName) {
      const printer = status.printer;
      if (!printer) return { ok: false, reason: 'No printer is chosen on the setup page.' };
      if (page.length > MAX_PAGE_BYTES) return { ok: false, reason: 'The page is too large.' };
      if (!formats.length) changed({ printer: await checkPrinter(printer) });
      if (status.printer?.state === 'unreachable' && !formats.length) return { ok: false, reason: 'The printer did not answer.' };
      const prepared = isPng(page) ? fromPng(page) : fromJpeg(page);
      if ('reason' in prepared) return { ok: false, reason: prepared.reason };
      const { format, document } = prepared;
      try {
        const reply = await ipp(printer.url, printJob(printer.url, format, document, jobName));
        if (!succeeded(reply)) return { ok: false, reason: `The printer refused the page (status ${reply.status.toString(16)}).` };
        note({ kind: 'device', message: `Printed: ${jobName}` });
        void check();
        return { ok: true };
      } catch (caught) {
        return { ok: false, reason: `The printer could not be reached: ${caught instanceof Error ? caught.message : 'no answer'}` };
      }
    },
    async scan() {
      const scanner = status.scanner;
      if (!scanner || status.scan === 'scanning') return;
      changed({ scan: 'scanning', error: null });
      scanned = undefined;
      try {
        capabilities ??= readCapabilities(await (await ask(`${scanner.url}/ScannerCapabilities`)).text());
        const job = await ask(`${scanner.url}/ScanJobs`, { method: 'POST', headers: { 'Content-Type': 'text/xml' }, body: scanSettings(chooseResolution(capabilities.resolutions), capabilities.max) });
        const location = job.headers.get('location');
        if (job.status !== 201 || !location) throw new Error(`the scanner answered ${job.status}`);
        const document = `${new URL(location, scanner.url).href.replace(/\/$/, '')}/NextDocument`;
        // The scanner warms up and moves its lamp; it answers 503 until the page is ready.
        const until = Date.now() + scanWaitMs;
        while (Date.now() < until) {
          const page = await fetcher(document, { signal: AbortSignal.timeout(scanWaitMs) });
          if (page.ok) {
            scanned = new Uint8Array(await page.arrayBuffer());
            note({ kind: 'device', message: 'Scanned a page (waiting on the setup page to be kept or discarded)' });
            return changed({ scan: 'ready' });
          }
          if (page.status !== 503) throw new Error(`the scanner answered ${page.status}`);
          await new Promise(resolve => setTimeout(resolve, scanPollMs));
        }
        throw new Error('the scanner took too long');
      } catch (caught) {
        changed({ scan: 'failed', error: `Scanning failed: ${caught instanceof Error ? caught.message : 'no answer'}` });
      }
    },
    pending: () => scanned,
    async keep() {
      if (!scanned || !familyArt) return undefined;
      const name = nextScan(await familyArt.list());
      if (!name || !(await familyArt.write(name, Buffer.from(scanned)))) return undefined;
      scanned = undefined;
      note({ kind: 'setup', message: `Family art: ${name} kept from the scanner` });
      changed({ scan: 'idle' });
      return name;
    },
    discard() {
      scanned = undefined;
      changed({ scan: 'idle', error: null });
    },
    stop: () => clearInterval(timer),
  };
}

// The width and height of a JPEG, from its start-of-frame marker.
export function jpegSize(jpeg: Uint8Array): { width: number; height: number } | undefined {
  let at = 2;
  while (at + 9 < jpeg.length) {
    if (jpeg[at] !== 0xff) return undefined;
    const marker = jpeg[at + 1];
    const length = (jpeg[at + 2] << 8) | jpeg[at + 3];
    if (marker >= 0xc0 && marker <= 0xc3) return { height: (jpeg[at + 5] << 8) | jpeg[at + 6], width: (jpeg[at + 7] << 8) | jpeg[at + 8] };
    at += 2 + length;
  }
  return undefined;
}

// A one-page A4 PDF showing the JPEG across the whole page, for printers that take PDF but not JPEG.
export function jpegPdf(jpeg: Uint8Array): Uint8Array {
  const { width, height } = jpegSize(jpeg) ?? { width: 1240, height: 1754 };
  const content = 'q 595 0 0 842 0 0 cm /Im0 Do Q';
  const parts: (string | Uint8Array)[] = [];
  const offsets: number[] = [];
  let length = 0;
  const add = (part: string | Uint8Array) => { parts.push(part); length += typeof part === 'string' ? Buffer.byteLength(part, 'latin1') : part.length; };
  const object = (n: number, body: string) => { offsets[n] = length; add(`${n} 0 obj\n${body}\nendobj\n`); };
  add('%PDF-1.4\n');
  object(1, '<< /Type /Catalog /Pages 2 0 R >>');
  object(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  object(3, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>');
  offsets[4] = length;
  add(`4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`);
  add(jpeg);
  add('\nendstream\nendobj\n');
  object(5, `<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
  const xref = length;
  add(`xref\n0 6\n0000000000 65535 f \n${[1, 2, 3, 4, 5].map(n => `${String(offsets[n]).padStart(10, '0')} 00000 n \n`).join('')}`);
  add(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return Buffer.concat(parts.map(part => (typeof part === 'string' ? Buffer.from(part, 'latin1') : part)));
}
