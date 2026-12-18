// Serves Machine Room's pages from development servers, so an edit to a page's code reloads the open browser
// while a parent and a coding agent build a game (Build mode, decision 112). Only for the laptop: the Pi serves
// built files and never loads this.
import type { IncomingMessage, ServerResponse } from 'node:http';
import path from 'node:path';
import { createServer, type ViteDevServer } from 'vite';
import { arucoExports } from '../../app/pages/aruco-exports.ts';

export type Live = {
  handle: (request: IncomingMessage, response: ServerResponse) => Promise<boolean>;
  // The websocket port each page's browser listens on for reload messages, by the page's address.
  reloadPorts: Map<string, number>;
  close: () => Promise<void>;
};

// Each page's Vite config names the address it is served at (`base`), so the pages are told apart by that.
export async function startLive(configs: string[], firstReloadPort = 24700): Promise<Live> {
  const servers: ViteDevServer[] = [];
  const reloadPorts = new Map<string, number>();
  for (const [index, configFile] of configs.entries()) {
    const reloadPort = firstReloadPort + index;
    const server = await createServer({
      configFile, appType: 'spa', clearScreen: false,
      // The servers share a process and would otherwise share one folder of prepared libraries, and each
      // would invalidate the others' (pages then fail to load Vue with a 504), so each page gets its own.
      cacheDir: path.join('node_modules/.vite-live', configFile.replace(/[^\w]+/g, '-')),
      // Several development servers share one process, so each one's reload messages need a port of their own.
      server: { middlewareMode: true, hmr: { port: reloadPort } },
      // The marker reader is old CommonJS that exports through `this`; the plugin names its exports for the
      // step that prepares libraries as well as for the build.
      optimizeDeps: { rolldownOptions: { plugins: [arucoExports()] } },
    });
    servers.push(server);
    reloadPorts.set(server.config.base, reloadPort);
  }
  // The longest address first, so /director/ never takes a request meant for a page below it.
  const ordered = [...servers].sort((a, b) => b.config.base.length - a.config.base.length);
  const handle = (request: IncomingMessage, response: ServerResponse) => new Promise<boolean>((resolve, reject) => {
    const path = new URL(request.url ?? '/', 'http://localhost').pathname;
    const server = ordered.find(found => path.startsWith(found.config.base));
    if (!server) return resolve(false);
    server.middlewares(request, response, (error?: unknown) => (error ? reject(error) : resolve(false)));
    response.once('close', () => resolve(true));
  });
  return { handle, reloadPorts, close: async () => { await Promise.all(servers.map(server => server.close())); } };
}
