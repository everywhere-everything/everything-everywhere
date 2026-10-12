import { defineConfig } from 'vite';

// One self-contained file, so the container image needs Node and nothing from node_modules.
export default defineConfig({
  ssr: { noExternal: true, target: 'node' },
  build: {
    ssr: 'server/src/main.ts',
    outDir: 'dist/server',
    emptyOutDir: true,
    target: 'node26',
    rollupOptions: {
      // Optional native speed-ups that ws tries to load; it works without them.
      external: ['bufferutil', 'utf-8-validate'],
      output: { entryFileNames: 'main.js' },
    },
  },
});
