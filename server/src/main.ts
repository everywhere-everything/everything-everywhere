import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { startServer, type Tls } from './server.ts';

// Player names are kept in memory only and never logged.
const port = Number(process.env.PORT ?? 8080);
const host = process.env.HOST || undefined;
const dist = process.env.DIST ?? 'dist';
// TLS_DIR holds server.key, server.crt and ca.crt from scripts/tls/make-certs.sh; without it there is no HTTPS port.
async function readTls(dir: string | undefined): Promise<Tls | undefined> {
  if (!dir) return undefined;
  const [key, cert, ca] = await Promise.all(['server.key', 'server.crt', 'ca.crt'].map(name => readFile(path.join(dir, name))));
  return { key, cert, ca, port: Number(process.env.HTTPS_PORT ?? 8443) };
}
// A missing or unreadable certificate leaves the phones without a camera, but the TV and director keep working.
const tls = await readTls(process.env.TLS_DIR || undefined).catch((error: Error) => {
  console.error(`No HTTPS for the phones: ${error.message}`);
  return undefined;
});
const running = await startServer({ dist, port, host, deck: process.env.STREAM_DECK !== 'off', tls });
console.log(`Machine Room is serving on port ${running.port}${running.securePort ? ` and HTTPS ${running.securePort}` : ''}.`);
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.on(signal, () => void running.close().then(() => process.exit(0)));
