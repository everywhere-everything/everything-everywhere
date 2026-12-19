import { defineConfig } from 'vite';
import { arucoExports } from '../../../pages/aruco-exports.ts';

// Madscan is served by the Pi's server under /tv/games/madscan/.
export default defineConfig({
  root: 'app/games/madscan/tv',
  base: '/tv/games/madscan/',
  plugins: [arucoExports()],
  build: { outDir: '../../../../dist/madscan', emptyOutDir: true },
});
