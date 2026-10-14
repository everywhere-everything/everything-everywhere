import { GAME_PATHS, SOCKET_PATH, type ServerMessage } from '#shared/protocol.ts';
import { LAB_PATH } from '#shared/lab.ts';
import { roomOf, setLanguage, t } from '#shared/i18n.ts';
import { paintPage } from '#shared/worlds.ts';
import { qrPath } from '../../../director/src/qr.ts';

// The TV's first screen on a new Machine Room: where to go to set it up. It leaves for the games once
// the family marks getting started done on the setup page.
const element = (id: string) => document.getElementById(id)!;

// A laptop or phone finds a plain address more reliably than a .local name.
export function setupUrl(directorUrls: string[]): string | undefined {
  const url = directorUrls.find(item => /^http:\/\/\d+\.\d+\.\d+\.\d+[:/]/.test(item)) ?? directorUrls[0];
  return url && `${url}setup`;
}

// Once the family has listed who plays, the welcome is to their room by name.
let room: string | undefined;
function show(url: string | undefined) {
  element('title').textContent = room ? t('welcome.titleNamed', { room }) : t('welcome.title');
  document.title = room ?? t('room.name');
  element('scan').textContent = t('welcome.scan');
  element('after').textContent = t('welcome.after');
  element('address').textContent = url ?? '';
  const qr = element('qr');
  if (!url) { qr.replaceChildren(); return; }
  const code = qrPath(url);
  qr.setAttribute('viewBox', `-4 -4 ${code.size + 8} ${code.size + 8}`);
  qr.innerHTML = `<rect x="-4" y="-4" width="${code.size + 8}" height="${code.size + 8}" fill="#fff"/><path d="${code.path}" fill="#000"/>`;
}

function connect() {
  const socket = new WebSocket(`${location.protocol === 'https:' ? 'wss:' : 'ws:'}//${location.host}${SOCKET_PATH}`);
  let game: keyof typeof GAME_PATHS = 'platformer';
  // The TV still reports itself, so the setup page sees that the TV is there.
  const report = setInterval(() => {
    if (socket.readyState !== WebSocket.OPEN) return;
    const controllers = navigator.getGamepads?.().flatMap(pad => (pad ? [pad.id] : [])) ?? [];
    socket.send(JSON.stringify({ type: 'tv-status', status: {
      game, state: 'waiting', players: 0, score: '', controllers, fps: 0, viewport: `${innerWidth}×${innerHeight}`, sound: 'on',
    } }));
  }, 2000);
  socket.onmessage = event => {
    const message = JSON.parse(event.data) as ServerMessage;
    if (message.type !== 'session') return;
    if (message.session.lab) { location.assign(LAB_PATH); return; }
    if (message.session.welcome === 'done') { location.assign(GAME_PATHS[message.session.game]); return; }
    game = message.session.game;
    setLanguage(message.session.language);
    document.documentElement.lang = message.session.language;
    paintPage(message.session.world);
    room = message.session.people.some(person => person.title === 'in-title') ? roomOf(message.session.people) : undefined;
    show(setupUrl(message.directorUrls));
  };
  socket.onclose = () => { clearInterval(report); setTimeout(connect, 1500); };
}

show(undefined);
connect();
