import { defineConfig } from 'vite';

// Firefly Jar is served by the Pi's server under /tv/games/firefly/.
export default defineConfig({
  root: 'examples/firefly',
  base: '/tv/games/firefly/',
  build: { outDir: '../../dist/firefly', emptyOutDir: true },
});
