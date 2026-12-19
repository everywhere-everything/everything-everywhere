// Machine Room for building: the pages reload as the code changes, with a throwaway store.
// Usage, from the repo root: yarn dev:live [game]   (PORT, default 8100)
import { startServer } from '../../app/server/src/server.ts';
import { openStore } from '../../app/server/src/store.ts';
import { startLive } from './live.ts';

const PAGES = [
  'app/games/platformer/tv/vite.config.ts',
  'app/pages/director/vite.config.ts', 'app/pages/phone/vite.config.ts', 'app/pages/tv/welcome/vite.config.ts',
  'app/pages/tv/lab/vite.config.ts', 'app/games/firefly/tv/vite.config.ts', 'app/games/cockpit/tv/vite.config.ts',
  'app/games/jamback/tv/vite.config.ts', 'app/games/madscan/tv/vite.config.ts',
];
const port = Number(process.env.PORT ?? 8100);
const game = process.argv[2] ?? 'cockpit';
const store = openStore(':memory:');
// A family that finished getting started, so /tv/ shows the games rather than the welcome screen.
store.set('family', { game, names: [], voice: null, music: null, welcome: 'done' } as never);
const live = await startLive(PAGES);
await startServer({ dist: 'dist', port, host: '127.0.0.1', store, deck: false, midi: 'off', preflight: 'off', live: live.handle } as never);
console.log(`Building on http://127.0.0.1:${port}/ (TV /tv/, director /director/, flow bench /director/flow). Pages reload on every edit.`);
