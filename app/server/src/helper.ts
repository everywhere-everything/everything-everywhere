// The server's side of the Pi helper (app/host/machine-room-helper.py): one JSON line out, one back.
import { connect } from 'node:net';
import { access } from 'node:fs/promises';

export const HELPER_ACTIONS = ['health', 'wifi', 'tv-logs', 'services', 'restart-tv', 'restart-server', 'reboot', 'shutdown'] as const;
// `paper-devices` (the setup page's printer search) and `power` (Device status) are the server's own; the gamekeeper cannot ask for them.
export type HelperAction = typeof HELPER_ACTIONS[number] | 'paper-devices' | 'power';
// These change the Pi, so the parent confirms them first.
export const DISRUPTIVE: readonly HelperAction[] = ['restart-tv', 'restart-server', 'reboot', 'shutdown'];
export type HelperReply = { ok: boolean; output: string };
export type Helper = { available: () => Promise<boolean>; run: (action: HelperAction) => Promise<HelperReply> };

export function createHelper(socket: string | undefined, timeoutMs = 35_000): Helper {
  return {
    available: async () => (socket ? access(socket).then(() => true, () => false) : false),
    run: action => new Promise(resolve => {
      if (!socket) return resolve({ ok: false, output: 'The Pi helper is not installed (run the deploy with --setup).' });
      const client = connect(socket);
      let reply = '';
      const done = (result: HelperReply) => { client.destroy(); resolve(result); };
      client.setTimeout(timeoutMs, () => done({ ok: false, output: 'The Pi helper did not answer in time.' }));
      client.on('connect', () => client.write(`${JSON.stringify({ action })}\n`));
      client.on('data', chunk => {
        reply += chunk.toString();
        if (!reply.includes('\n')) return;
        try { done(JSON.parse(reply) as HelperReply); } catch { done({ ok: false, output: 'The Pi helper gave an unreadable answer.' }); }
      });
      client.on('error', error => done({ ok: false, output: `The Pi helper could not be reached: ${error.message}` }));
    }),
  };
}
