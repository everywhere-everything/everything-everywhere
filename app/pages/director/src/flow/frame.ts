// What the flow bench and its phone frames say to each other (postMessage between same-origin windows).
import type { CockpitKit, CockpitView, Command, Feeling } from '#shared/protocol.ts';
import type { Language } from '#shared/i18n.ts';
import type { Words } from '#shared/worlds.ts';

export type FrameRole = 'pilot' | 'repair';
export type ToFrame = { view: CockpitView; kit: CockpitKit; words: Words['cockpit']; language: Language; feeling: Feeling | null; playing: boolean };
export type FromFrame = { role: FrameRole; command: Command };
