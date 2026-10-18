import { ref, shallowRef } from 'vue';
import { SOCKET_PATH } from './protocol.ts';
import { paintPage } from './worlds.ts';
import type { LabEvent, PictureSignal } from './lab.ts';
import type { ActivityEntry, ChatEntry, CockpitInput, CockpitKit, CockpitView, Command, ServerMessage, Session, Status } from './protocol.ts';

const KEEP_ACTIVITY = 200;

export type Link = 'connecting' | 'connected' | 'disconnected';

// One socket to the Pi for the Vue apps (the director and the phones), reopened after a drop so they
// recover when the Pi restarts. `hello` is sent on every (re)connect, so the server knows what a phone is.
export function useConnection(hello: () => Command | undefined = () => undefined) {
  const link = ref<Link>('connecting');
  const session = shallowRef<Session>();
  const status = shallowRef<Status>();
  const view = shallowRef<CockpitView>();
  const phoneUrls = shallowRef<string[]>([]);
  const kit = shallowRef<CockpitKit>();
  // Newest first; filled only on pages that ask for it with `activity-request`.
  const activity = shallowRef<ActivityEntry[]>([]);
  // The gamekeeper chat: saved entries, words still streaming in by entry id, and whether it is thinking.
  const chat = shallowRef<ChatEntry[]>([]);
  const drafts = shallowRef<Record<string, string>>({});
  const thinking = ref(false);
  const inputs = { listener: (_input: CockpitInput) => {}, lab: (_event: LabEvent) => {}, picture: (_signal: PictureSignal) => {} };
  let socket: WebSocket | undefined;

  function open() {
    const protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
    socket = new WebSocket(`${protocol}//${location.host}${SOCKET_PATH}`);
    socket.onopen = () => {
      link.value = 'connected';
      const greeting = hello();
      if (greeting) send(greeting);
    };
    socket.onmessage = event => {
      const message = JSON.parse(event.data) as ServerMessage;
      if (message.type === 'session') {
        paintPage(message.session.world);
        session.value = message.session; phoneUrls.value = message.phoneUrls; kit.value = message.kit;
      }
      if (message.type === 'status') status.value = message.status;
      if (message.type === 'cockpit-view') view.value = message.view;
      if (message.type === 'cockpit-input') inputs.listener(message.input);
      if (message.type === 'lab-event') inputs.lab(message.event);
      if (message.type === 'madscan-signal' || message.type === 'cockpit-signal') inputs.picture(message.signal);
      if (message.type === 'gamekeeper-history') { chat.value = message.entries; drafts.value = {}; }
      if (message.type === 'gamekeeper') {
        const event = message.event;
        if (event.kind === 'busy') thinking.value = event.busy;
        if (event.kind === 'delta') drafts.value = { ...drafts.value, [event.id]: (drafts.value[event.id] ?? '') + event.text };
        if (event.kind === 'entry') {
          const known = chat.value.findIndex(item => item.id === event.entry.id);
          chat.value = known >= 0 ? chat.value.with(known, event.entry) : [...chat.value, event.entry];
          if (drafts.value[event.entry.id] !== undefined) { const { [event.entry.id]: _done, ...rest } = drafts.value; drafts.value = rest; }
        }
      }
      if (message.type === 'activity') {
        activity.value = (message.mode === 'all' ? message.entries : [...message.entries, ...activity.value]).slice(0, KEEP_ACTIVITY);
      }
    };
    socket.onclose = () => {
      link.value = 'disconnected';
      setTimeout(open, 1500);
    };
  }

  function send(command: Command) {
    if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(command));
  }

  open();
  const onInput = (listener: (input: CockpitInput) => void) => { inputs.listener = listener; };
  const onLabEvent = (listener: (event: LabEvent) => void) => { inputs.lab = listener; };
  // A live picture (Madscan's, or the cockpit engineer's): the TV's answer to this phone's camera.
  const onPictureSignal = (listener: (signal: PictureSignal) => void) => { inputs.picture = listener; };
  return { link, session, status, view, phoneUrls, kit, activity, chat, drafts, thinking, send, onInput, onLabEvent, onPictureSignal };
}
export type Connection = ReturnType<typeof useConnection>;
