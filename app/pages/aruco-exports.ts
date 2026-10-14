import type { Plugin } from 'vite';

// js-aruco2 exports through `this`, which the bundler does not read as CommonJS exports; this names them as exports.
export function arucoExports(): Plugin {
  return {
    name: 'aruco-exports',
    transform(code, id) {
      if (!/js-aruco2[\\/]src[\\/](aruco|cv)\.js$/.test(id)) return undefined;
      return code.replace(/^this\.(AR|CV) = /m, 'exports.$1 = ').replace('var CV = this.CV || require', 'var CV = require');
    },
  };
}
