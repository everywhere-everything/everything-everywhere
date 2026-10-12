import { defineConfig } from 'vite';

// Firefly Jar is served by the Pi's server under /firefly/.
export default defineConfig({
  root: 'examples/firefly',
  base: '/firefly/',
  build: { outDir: '../../dist/firefly', emptyOutDir: true },
});
