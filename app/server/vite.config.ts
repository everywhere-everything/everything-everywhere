import { defineConfig } from 'vite';

// One file, so the container image only needs node_modules for the native Stream Deck addon.
export default defineConfig({
  ssr: { noExternal: true, target: 'node' },
  build: {
    ssr: 'app/server/src/main.ts',
    outDir: 'dist/server',
    emptyOutDir: true,
    target: 'node26',
    rollupOptions: {
      // Optional native speed-ups that ws tries to load (it works without them), and the Stream Deck and
      // SQLite libraries and the MIDI library, whose native addons are installed into the image instead.
      external: ['bufferutil', 'utf-8-validate', '@elgato-stream-deck/node', '@julusian/midi', 'better-sqlite3'],
      output: { entryFileNames: 'main.js' },
    },
  },
});
