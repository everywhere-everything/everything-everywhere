import { ref, shallowRef } from 'vue';
import { SOCKET_PATH } from './protocol.ts';
import type { CockpitInput, CockpitView, Command, ServerMessage, Session, Status } from './protocol.ts';

export type Link = 'connecting' | 'connected' | 'disconnected';

// One socket to the Pi for the Vue apps (the director and the phones), reopened after a drop so they
// recover when the Pi restarts. `hello` is sent on every (re)connect, so the server knows what a phone is.
export function useConnection(hello: () => Command | undefined = () => undefined) {
  const link = ref<Link>('connecting');
  const session = shallowRef<Session>();
  const status = shallowRef<Status>();
  const view = shallowRef<CockpitView>();
  const phoneUrls = shallowRef<string[]>([]);
  const inputs = { listener: (_input: CockpitInput) => {} };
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
      if (message.type === 'session') { session.value = message.session; phoneUrls.value = message.phoneUrls; }
      if (message.type === 'status') status.value = message.status;
      if (message.type === 'cockpit-view') view.value = message.view;
      if (message.type === 'cockpit-input') inputs.listener(message.input);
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
  return { link, session, status, view, phoneUrls, send, onInput };
}
export type Connection = ReturnType<typeof useConnection>;
