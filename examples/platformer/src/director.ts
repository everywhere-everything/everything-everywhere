import { SOCKET_PATH } from '../../../shared/protocol.ts';
import type { Command, ServerMessage, Session } from '../../../shared/protocol.ts';

// `standalone` means no session server answered (a static preview), so the game plays without a director.
export type DirectorMode = 'connecting' | 'directed' | 'standalone';

export class DirectorLink {
  mode: DirectorMode = 'connecting';
  session: Session | undefined;
  directorUrls: string[] = [];
  onSession: (session: Session) => void = () => {};
  private socket: WebSocket | undefined;

  connect(): void {
    if (typeof WebSocket !== 'function' || location.protocol === 'file:') { this.mode = 'standalone'; return; }
    const protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
    const socket = new WebSocket(`${protocol}//${location.host}${SOCKET_PATH}`);
    this.socket = socket;
    socket.onopen = () => { this.mode = 'directed'; };
    socket.onmessage = event => {
      const message = JSON.parse(event.data) as ServerMessage;
      if (message.type !== 'session') return;
      this.session = message.session;
      this.directorUrls = message.directorUrls;
      this.onSession(message.session);
    };
    // Once directed, keep the last session and keep trying; the game carries on meanwhile.
    socket.onclose = () => {
      if (this.mode === 'connecting') this.mode = 'standalone';
      else setTimeout(() => this.connect(), 1500);
    };
  }

  send(command: Command): void {
    if (this.socket?.readyState === WebSocket.OPEN) this.socket.send(JSON.stringify(command));
  }
}
