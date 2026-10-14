import { defineConfig } from 'vite';
import { arucoExports } from '../../aruco-exports.ts';

// The lab (docs/proposals/lab.md), served by the Pi's server under /tv/lab/.
export default defineConfig({
  root: 'app/pages/tv/lab',
  base: '/tv/lab/',
  plugins: [arucoExports()],
  build: { outDir: '../../../../dist/lab', emptyOutDir: true },
});
