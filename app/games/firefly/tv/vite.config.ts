import { defineConfig } from 'vite';

// Firefly Jar is served by the Pi's server under /tv/games/firefly/.
export default defineConfig({
  root: 'app/games/firefly/tv',
  base: '/tv/games/firefly/',
  build: { outDir: '../../../../dist/firefly', emptyOutDir: true },
});
