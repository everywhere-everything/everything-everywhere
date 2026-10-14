// Layer 0: plain commands answered without any model, in Dutch or English. Free, instant and offline.
import { GAME_TITLES } from '#shared/protocol.ts';
import type { Command, Game } from '#shared/protocol.ts';

export type LocalAnswer = { commands: Command[]; reply: string } | { describe: true };

const GAME_WORDS: [RegExp, Game][] = [
  [/^(platformer|platform|springspel)$/, 'platformer'],
  [/^(firefly( jar)?|vuurvlieg(jes|en)?)$/, 'firefly'],
  [/^(cockpit|ruimteschip|spaceship|ruimte)$/, 'cockpit'],
  [/^(jamback|jam back|music box|musicbox|speeldoos|muziekdoos)$/, 'jamback'],
  [/^(madscan|mad scan|eggs?|egg hunt|eieren|eierenjacht|paaseieren)$/, 'madscan'],
];

export function answerLocally(text: string): LocalAnswer | undefined {
  const said = text.toLowerCase().normalize('NFC').replace(/[.!?]+$/, '').replace(/\s+/g, ' ').trim();
  if (/^(start|begin|go|start (het )?spel|start the game|start (a )?round)$/.test(said)) return { commands: [{ type: 'start' }], reply: 'Round started.' };
  if (/^(stop|stoppen|stop (het )?spel|stop the game|stop the round)$/.test(said)) return { commands: [{ type: 'stop' }], reply: 'Round stopped.' };
  if (/^(status|hoe staat het ervoor|how are things|what'?s happening)$/.test(said)) return { describe: true };
  if (/^(muziek|music) (aan|on|play|spelen)$/.test(said)) return { commands: [{ type: 'music-resume' }], reply: 'Music on.' };
  if (/^(muziek|music) (uit|off|pause|pauze|stop)$/.test(said)) return { commands: [{ type: 'music-pause' }], reply: 'Music paused.' };
  const game = /^(?:(?:kies|speel|choose|play|switch to|naar) )?(.+)$/.exec(said)?.[1] ?? '';
  for (const [pattern, choice] of GAME_WORDS) {
    if (pattern.test(game)) return { commands: [{ type: 'select-game', game: choice }], reply: `The TV now shows ${GAME_TITLES[choice]}.` };
  }
  return undefined;
}
