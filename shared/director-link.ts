import { GAME_PATHS, SOCKET_PATH } from './protocol.ts';
import type { Command, Game, ServerMessage, Session } from './protocol.ts';

// `standalone` means no session server answered (a static preview), so the game plays without a director.
export type DirectorMode = 'connecting' | 'directed' | 'standalone';

// Each TV game holds one link. When the director picks another game, the TV opens that game's page.
export class DirectorLink {
  mode: DirectorMode = 'connecting';
  readonly game: Game;
  session: Session | undefined;
  directorUrls: string[] = [];
  onSession: (session: Session) => void = () => {};
  private socket: WebSocket | undefined;

  constructor(game: Game) {
    this.game = game;
  }

  connect(): void {
    if (typeof WebSocket !== 'function' || location.protocol === 'file:') { this.mode = 'standalone'; return; }
    const protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
    const socket = new WebSocket(`${protocol}//${location.host}${SOCKET_PATH}`);
    this.socket = socket;
    socket.onopen = () => { this.mode = 'directed'; };
    socket.onmessage = event => {
      const message = JSON.parse(event.data) as ServerMessage;
      if (message.type !== 'session') return;
      if (message.session.game !== this.game) { location.assign(GAME_PATHS[message.session.game]); return; }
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
