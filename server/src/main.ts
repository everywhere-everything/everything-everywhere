import { startServer } from './server.ts';

// Player names are kept in memory only and never logged.
const port = Number(process.env.PORT ?? 8080);
const host = process.env.HOST || undefined;
const dist = process.env.DIST ?? 'dist';
const running = await startServer({ dist, port, host });
console.log(`Machine Room is serving on port ${running.port}.`);
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.on(signal, () => void running.close().then(() => process.exit(0)));
