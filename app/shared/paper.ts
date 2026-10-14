// The family's printer and scanner on the home network: paper the children can hold, and paper into the games.
// The Pi prints with IPP Everywhere and scans with eSCL (AirScan); see docs/hardware.md.

export type PaperKind = 'printer' | 'scanner';
// `needs-attention` is out of paper, a jam, an open door or no ink; `notes` say which, in the parent's words.
export type PaperState = 'ready' | 'busy' | 'needs-attention' | 'unreachable';
export type PaperDevice = { url: string; name: string; state: PaperState; notes: string[] };
// What the Pi's Bonjour service found on the network.
export type PaperFound = { kind: PaperKind; name: string; url: string };
export type ScanState = 'idle' | 'scanning' | 'ready' | 'failed';
export type PaperStatus = {
  printer: PaperDevice | null; scanner: PaperDevice | null;
  // How the last search on the network went; `findProblem` says why it failed, in the parent's words.
  found: PaperFound[]; finding: Finding; findProblem: string | null;
  // A scan waits on the director until the parent keeps or discards it; `error` says why the last job failed.
  scan: ScanState; error: string | null;
};
export type Finding = 'idle' | 'finding' | 'no-helper' | 'found' | 'none-found' | 'failed';
export const NO_PAPER: PaperStatus = { printer: null, scanner: null, found: [], finding: 'idle', findProblem: null, scan: 'idle', error: null };

// Why the Pi helper's search failed. Without avahi-browse, which the deploy's set-up installs, it cannot look at all.
export function findProblem(output: string): string {
  if (/avahi-browse.*(No such file|not found)/i.test(output)) return 'The Pi cannot look yet: it needs avahi-browse, which the deploy\'s set-up installs (yarn deploy --setup).';
  if (/daemon not running|Failed to create client/i.test(output)) return 'The Pi\'s Bonjour service (avahi-daemon) is not running.';
  return `The search failed: ${output.split('\n')[0].slice(0, 160) || 'no answer from the Pi helper'}`;
}

// A printed page, as the director or a game draws it: A4 at 300 dots per inch, sent as a PNG so lines and words stay
// sharp. The Pi turns it into what the printer takes.
export const PAGE = { width: 2480, height: 3508, dpi: 300 };
export const MAX_PAGE_BYTES = 6 * 1024 * 1024;

// Only addresses in the home: `.local` names, and the private address ranges. The Pi never reaches out of the
// house for a printer, whatever is typed.
export function isHomeHost(host: string): boolean {
  const name = host.toLowerCase().replace(/\.$/, '');
  if (/^[a-z0-9-]+(\.[a-z0-9-]+)*\.local$/.test(name)) return true;
  const parts = name.split('.').map(Number);
  if (parts.length !== 4 || parts.some(part => !Number.isInteger(part) || part < 0 || part > 255) || !/^[\d.]+$/.test(name)) return false;
  const [a, b] = parts;
  return a === 10 || (a === 192 && b === 168) || (a === 172 && b >= 16 && b <= 31);
}

// The address a parent typed, as the device's full address: a bare name or number gets the usual port and path
// (631 and ipp/print for a printer, 80 and eSCL for a scanner). Undefined when it is not a home address.
export function deviceUrl(kind: PaperKind, typed: string): string | undefined {
  const input = typed.trim();
  if (!input) return undefined;
  let url: URL;
  try { url = new URL(/^[a-z]+:\/\//i.test(input) ? input.replace(/^ipp:/i, 'http:') : `http://${input}`); } catch { return undefined; }
  if (url.protocol !== 'http:' || url.username || url.password || !isHomeHost(url.hostname)) return undefined;
  const port = url.port || (kind === 'printer' ? '631' : '80');
  const path = url.pathname === '/' ? (kind === 'printer' ? '/ipp/print' : '/eSCL') : url.pathname.replace(/\/$/, '');
  return `http://${url.hostname}:${port}${path}`;
}

// The Pi's Bonjour service (avahi-browse --parsable --resolve) lists each device as a line:
// `=;wlan0;IPv4;Name;_ipp._tcp;local;host.local;192.168.1.20;631;"rp=ipp/print" "ty=Make Model"`.
export function readFound(output: string): PaperFound[] {
  const found: PaperFound[] = [];
  for (const line of output.split('\n')) {
    const fields = line.split(';');
    if (fields[0] !== '=' || fields[2] !== 'IPv4' || fields.length < 9) continue;
    // avahi names the printer type "Internet Printer" unless asked not to; scanners have no name in its list.
    const kind: PaperKind | undefined = fields[4] === '_ipp._tcp' || fields[4] === 'Internet Printer' ? 'printer' : fields[4] === '_uscan._tcp' ? 'scanner' : undefined;
    const address = fields[7], port = fields[8];
    if (!kind || !isHomeHost(address)) continue;
    const txt = Object.fromEntries([...(fields.slice(9).join(';')).matchAll(/"([^"=]+)=([^"]*)"/g)].map(match => [match[1], match[2]]));
    const path = (kind === 'printer' ? txt.rp ?? 'ipp/print' : txt.rs ?? 'eSCL').replace(/^\/+/, '');
    // avahi escapes names: "\032" is a space.
    const name = (txt.ty || fields[3]).replace(/\\(\d{3})/g, (_, code: string) => String.fromCharCode(Number(code))).slice(0, 80);
    const url = `http://${address}:${port}/${path}`;
    if (!found.some(item => item.url === url)) found.push({ kind, name, url });
  }
  return found;
}

// A printer's reasons for needing attention, in words for the parent. Reasons that only report are left out.
const REASONS: Record<string, string> = {
  'media-empty': 'out of paper', 'media-needed': 'out of paper', 'media-jam': 'paper jam', 'door-open': 'a door is open',
  'cover-open': 'the cover is open', 'toner-empty': 'out of toner', 'toner-low': 'toner low', 'marker-supply-empty': 'out of ink',
  'marker-supply-low': 'ink low', 'offline': 'offline', 'paused': 'paused', 'output-area-full': 'output tray full',
};
export function printerNotes(reasons: string[]): string[] {
  const notes = reasons
    .map(reason => reason.replace(/-(report|warning|error)$/, ''))
    .flatMap(reason => (REASONS[reason] ? [REASONS[reason]] : []));
  return [...new Set(notes)];
}

// IPP's printer-state: 3 idle, 4 printing, 5 stopped. Errors in the reasons need the parent even while idle.
export function printerState(state: number | undefined, reasons: string[]): PaperState {
  if (state === 5 || reasons.some(reason => reason.endsWith('-error'))) return 'needs-attention';
  return state === 4 ? 'busy' : 'ready';
}
