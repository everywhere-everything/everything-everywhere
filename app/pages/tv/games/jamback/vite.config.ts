import { defineConfig } from 'vite';

// Jamback is served by the Pi's server under /tv/games/jamback/.
export default defineConfig({
  root: 'app/pages/tv/games/jamback',
  base: '/tv/games/jamback/',
  build: { outDir: '../../../../../dist/jamback', emptyOutDir: true },
});
