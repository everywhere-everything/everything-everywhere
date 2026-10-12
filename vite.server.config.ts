import { defineConfig } from 'vite';

// One file, so the container image only needs node_modules for the native Stream Deck addon.
export default defineConfig({
  ssr: { noExternal: true, target: 'node' },
  build: {
    ssr: 'server/src/main.ts',
    outDir: 'dist/server',
    emptyOutDir: true,
    target: 'node26',
    rollupOptions: {
      // Optional native speed-ups that ws tries to load (it works without them), and the Stream Deck
      // library, whose native HID addon is installed into the image instead.
      external: ['bufferutil', 'utf-8-validate', '@elgato-stream-deck/node'],
      output: { entryFileNames: 'main.js' },
    },
  },
});
