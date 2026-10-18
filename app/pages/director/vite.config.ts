import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import { arucoExports } from '../aruco-exports.ts';

// The director is served by the Pi's server under /director/; the flow bench's phone frame is a page of its own.
const page = (file: string) => fileURLToPath(new URL(file, import.meta.url));
export default defineConfig({
  root: 'app/pages/director',
  base: '/director/',
  plugins: [vue(), arucoExports()],
  build: {
    outDir: '../../../dist/director', emptyOutDir: true,
    rollupOptions: { input: { director: page('index.html'), phone: page('flow/phone.html') } },
  },
});
