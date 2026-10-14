import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

// The project's website: static files with relative paths, so it can be opened or hosted anywhere. Not served by the Pi.
export default defineConfig({
  root: 'website',
  base: './',
  plugins: [vue()],
  build: { outDir: '../dist/site', emptyOutDir: true },
});
