import { defineConfig } from 'vite';

// The lab (docs/proposals/lab.md), served by the Pi's server under /tv/lab/.
export default defineConfig({
  root: 'app/pages/tv/lab',
  base: '/tv/lab/',
  build: { outDir: '../../../../dist/lab', emptyOutDir: true },
});
