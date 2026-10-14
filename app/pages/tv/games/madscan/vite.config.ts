import { defineConfig } from 'vite';
import { arucoExports } from '../../../aruco-exports.ts';

// Madscan is served by the Pi's server under /tv/games/madscan/.
export default defineConfig({
  root: 'app/pages/tv/games/madscan',
  base: '/tv/games/madscan/',
  plugins: [arucoExports()],
  build: { outDir: '../../../../../dist/madscan', emptyOutDir: true },
});
