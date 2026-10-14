import { defineConfig } from 'vite';

// The TV's welcome screen on a new Machine Room, served by the Pi's server under /tv/welcome/.
export default defineConfig({
  root: 'app/pages/tv/welcome',
  base: '/tv/welcome/',
  build: { outDir: '../../../../dist/welcome', emptyOutDir: true },
});
