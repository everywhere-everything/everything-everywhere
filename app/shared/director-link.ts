import { GAME_PATHS, SOCKET_PATH, WELCOME_PATH } from './protocol.ts';
import { LAB_PATH } from './lab.ts';
import { roomOf, setLanguage, translate, type MessageKey } from './i18n.ts';
import { paintPage } from './worlds.ts';
import type { CockpitInput, CockpitKit, Command, Game, ServerMessage, Session } from './protocol.ts';

// `standalone` means no session server answered (a static preview), so the game plays without a director.
export type DirectorMode = 'connecting' | 'directed' | 'standalone';

// Each TV page holds one link: a game's, or the lab's (docs/proposals/lab.md).
export type TvPage = Game | 'lab';

// When the director picks another game or opens the lab, the TV opens that page.
export class DirectorLink {
  mode: DirectorMode = 'connecting';
  readonly page: TvPage;
  session: Session | undefined;
  directorUrls: string[] = [];
  phoneUrls: string[] = [];
  // Unknown until the server answers; a standalone page takes repairs from anything.
  kit: CockpitKit | undefined;
  onSession: (session: Session) => void = () => {};
  onInput: (input: CockpitInput) => void = () => {};
  // A storyteller line to play: `url` serves it in the narrator's voice.
  onNarrate: (url: string) => void = () => {};
  // Every other message, such as the lab's device events and the status the Pi sends to screens that watch.
  onMessage: (message: ServerMessage) => void = () => {};
  private socket: WebSocket | undefined;
  private watchers: ((session: Session) => void)[] = [];

  constructor(page: TvPage) {
    this.page = page;
  }

  connect(): void {
    if (typeof WebSocket !== 'function' || location.protocol === 'file:') { this.mode = 'standalone'; return; }
    const protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
    const socket = new WebSocket(`${protocol}//${location.host}${SOCKET_PATH}`);
    this.socket = socket;
    socket.onopen = () => { this.mode = 'directed'; };
    socket.onmessage = event => {
      const message = JSON.parse(event.data) as ServerMessage;
      if (message.type === 'cockpit-input') this.onInput(message.input);
      if (message.type === 'narrate') this.onNarrate(message.url);
      if (message.type !== 'session') return this.onMessage(message);
      const page = pageFor(message.session);
      if (page !== this.page) { location.assign(page === 'lab' ? LAB_PATH : page === 'welcome' ? WELCOME_PATH : GAME_PATHS[page]); return; }
      this.session = message.session;
      setLanguage(message.session.language);
      // A new world reaches the page the moment the director picks it.
      paintPage(message.session.world);
      document.documentElement.lang = message.session.language;
      showRoomName(this.page, message.session);
      this.directorUrls = message.directorUrls;
      this.phoneUrls = message.phoneUrls;
      this.kit = message.kit;
      this.onSession(message.session);
      for (const watcher of this.watchers) watcher(message.session);
    };
    // Once directed, keep the last session and keep trying; the game carries on meanwhile.
    socket.onclose = () => {
      if (this.mode === 'connecting') this.mode = 'standalone';
      else setTimeout(() => this.connect(), 1500);
    };
  }

  // For parts shared by every game, such as the preflight, alongside the game's own `onSession`.
  watch(watcher: (session: Session) => void): void {
    this.watchers.push(watcher);
  }

  // Tells the storyteller about a moment in the game (see GAME_EVENTS).
  event(event: string, detail = ''): void {
    if (this.page !== 'lab') this.send({ type: 'game-event', game: this.page, event, detail });
  }

  send(command: Command): void {
    if (this.socket?.readyState === WebSocket.OPEN) this.socket.send(JSON.stringify(command));
  }
}

// The page the TV should show: the lab while it is open, then the welcome screen on a new Machine Room, then the game.
export function pageFor(session: Session): TvPage | 'welcome' {
  if (session.lab) return 'lab';
  if (session.welcome === 'showing') return 'welcome';
  return session.game;
}

// The room's name after the family ("Max & Finn's Machine Room") on the start screen and in the tab's title.
function showRoomName(page: TvPage, session: Session) {
  const room = roomOf(session.people, session.language);
  const label = document.getElementById('room-name');
  if (label) label.textContent = room;
  document.title = `${page === 'lab' ? 'Lab' : translate(session.language, `tv.title.${page}` as MessageKey)} · ${room}`;
}
