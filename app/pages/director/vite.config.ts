import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import { arucoExports } from '../aruco-exports.ts';

// The director is served by the Pi's server under /director/, with the cockpit flow bench at /director/flow/.
const page = (file: string) => fileURLToPath(new URL(file, import.meta.url));
export default defineConfig({
  root: 'app/pages/director',
  base: '/director/',
  plugins: [vue(), arucoExports()],
  build: {
    outDir: '../../../dist/director', emptyOutDir: true,
    rollupOptions: { input: { director: page('index.html'), flow: page('flow/index.html'), phone: page('flow/phone.html') } },
  },
});
