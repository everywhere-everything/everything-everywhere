import { defineConfig } from 'vite';

// The platformer is served by the Pi's server under /tv/games/platformer/.
export default defineConfig({
  root: 'app/games/platformer/tv',
  base: '/tv/games/platformer/',
  build: { outDir: '../../../../dist/platformer', emptyOutDir: true },
});
