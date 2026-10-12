import { defineConfig } from 'vite';

// Cockpit is served by the Pi's server under /cockpit/.
export default defineConfig({
  root: 'examples/cockpit',
  base: '/cockpit/',
  build: { outDir: '../../dist/cockpit', emptyOutDir: true },
});
