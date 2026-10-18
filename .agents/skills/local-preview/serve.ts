// The Machine Room server from the built `dist`, with a throwaway store, for checking pages by hand.
// Usage, from the repo root: node .agents/skills/local-preview/serve.ts [game]   (PORT, default 8099)
import { startServer } from '../../../app/server/src/server.ts';
import { openStore } from '../../../app/server/src/store.ts';

const port = Number(process.env.PORT ?? 8099);
const game = process.argv[2] ?? 'cockpit';
const store = openStore(':memory:');
// A family that finished getting started, so /tv/ shows the games rather than the welcome screen.
store.set('family', { game, names: [], voice: null, music: null, welcome: 'done' } as never);
await startServer({ dist: 'dist', port, host: '127.0.0.1', store, deck: false, midi: 'off', preflight: 'off' } as never);
console.log(`Machine Room on http://127.0.0.1:${port}/ (cockpit flow bench: http://127.0.0.1:${port}/director/flow/)`);
