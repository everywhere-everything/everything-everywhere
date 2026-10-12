import { ref, shallowRef } from 'vue';
import { SOCKET_PATH } from '../../shared/protocol.ts';
import type { Command, ServerMessage, Session, Status } from '../../shared/protocol.ts';

export type Link = 'connecting' | 'connected' | 'disconnected';

// One socket to the Pi, reopened after a drop so the director recovers when the Pi restarts.
export function useConnection() {
  const link = ref<Link>('connecting');
  const session = shallowRef<Session>();
  const status = shallowRef<Status>();
  let socket: WebSocket | undefined;

  function open() {
    const protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
    socket = new WebSocket(`${protocol}//${location.host}${SOCKET_PATH}`);
    socket.onopen = () => { link.value = 'connected'; };
    socket.onmessage = event => {
      const message = JSON.parse(event.data) as ServerMessage;
      if (message.type === 'session') session.value = message.session;
      if (message.type === 'status') status.value = message.status;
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
  return { link, session, status, send };
}
