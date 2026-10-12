import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

// The kids' phone app is served by the Pi's server under /phone/, over HTTPS for the camera.
export default defineConfig({
  root: 'phone',
  base: '/phone/',
  plugins: [vue()],
  build: { outDir: '../dist/phone', emptyOutDir: true },
});
