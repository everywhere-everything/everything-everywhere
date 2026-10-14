import { ref } from 'vue';
import type { Command } from '#shared/protocol.ts';

// Who is directing from this browser, remembered here only; the Pi hears it again on every reconnect.
const DIRECTING_KEY = 'machine-room.directing';
export const directing = ref((() => { try { return localStorage.getItem(DIRECTING_KEY) ?? ''; } catch { return ''; } })());

export const directingHello = (): Command => ({ type: 'director-who', person: directing.value || null });

export function direct(name: string, send: (command: Command) => void) {
  directing.value = name;
  try { localStorage.setItem(DIRECTING_KEY, name); } catch { /* remembered for this visit only */ }
  send({ type: 'director-who', person: name || null });
}
