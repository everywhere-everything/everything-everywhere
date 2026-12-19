import { defineConfig } from 'vite';

// Cockpit is served by the Pi's server under /tv/games/cockpit/.
export default defineConfig({
  root: 'app/games/cockpit/tv',
  base: '/tv/games/cockpit/',
  build: { outDir: '../../../../dist/cockpit', emptyOutDir: true },
});
