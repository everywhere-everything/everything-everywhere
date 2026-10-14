import { cpSync, mkdirSync } from 'node:fs';
import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

// The recogniser's WebAssembly runs from the Pi, so recognising objects works without the internet.
const WASM_FILES = ['vision_wasm_internal.js', 'vision_wasm_internal.wasm', 'vision_wasm_nosimd_internal.js', 'vision_wasm_nosimd_internal.wasm'];
const copyRecogniser = {
  name: 'copy-recogniser-wasm',
  closeBundle() {
    mkdirSync('dist/phone/mediapipe', { recursive: true });
    for (const file of WASM_FILES) cpSync(`node_modules/@mediapipe/tasks-vision/wasm/${file}`, `dist/phone/mediapipe/${file}`);
  },
};

// The kids' phone app is served by the Pi's server under /phone/, over HTTPS for the camera.
export default defineConfig({
  root: 'app/pages/phone',
  base: '/phone/',
  plugins: [vue(), copyRecogniser],
  build: { outDir: '../../../dist/phone', emptyOutDir: true },
});
