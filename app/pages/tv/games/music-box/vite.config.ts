import { defineConfig } from 'vite';

// Music Box is served by the Pi's server under /tv/games/music-box/.
export default defineConfig({
  root: 'app/pages/tv/games/music-box',
  base: '/tv/games/music-box/',
  build: { outDir: '../../../../../dist/music-box', emptyOutDir: true },
});
