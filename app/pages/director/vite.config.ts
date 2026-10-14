import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

// The director is served by the Pi's server under /director/.
export default defineConfig({
  root: 'app/pages/director',
  base: '/director/',
  plugins: [vue()],
  build: { outDir: '../../../dist/director', emptyOutDir: true },
});
