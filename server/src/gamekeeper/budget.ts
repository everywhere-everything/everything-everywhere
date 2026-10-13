// Which provider answers, and whether today's budget allows it. Shared by the chat and the storyteller,
// so the daily cap covers everything the AI does.
import type { GamekeeperProvider } from '../../../shared/protocol.ts';
import type { GamekeeperSettings, Store } from '../store.ts';
import { startOfDay } from './pricing.ts';
import type { Provider } from './provider.ts';

export const DEFAULT_SETTINGS: GamekeeperSettings = { provider: 'claude', dailyCapEur: 2, eurPerUsd: 0.86 };
export const settingsOf = (store: Store): GamekeeperSettings => ({ ...DEFAULT_SETTINGS, ...store.get('gamekeeper') });
export const spentTodayEur = (store: Store) => store.usageSince(startOfDay()).costUsd * settingsOf(store).eurPerUsd;

export type Pick = { name: GamekeeperProvider; provider: Provider } | { refusal: 'no-model' | 'budget' };

// The chosen provider first, the other when it is not set up or is failing.
export function pickProvider(store: Store, providers: Record<GamekeeperProvider, Provider>): Pick {
  const { provider, dailyCapEur } = settingsOf(store);
  const order: GamekeeperProvider[] = provider === 'openai' ? ['openai', 'claude'] : ['claude', 'openai'];
  const usable = order.filter(name => providers[name].state() !== 'not-set-up');
  if (!usable.length) return { refusal: 'no-model' };
  if (spentTodayEur(store) >= dailyCapEur) return { refusal: 'budget' };
  const name = usable.find(item => providers[item].state() === 'ready') ?? usable[0];
  return { name, provider: providers[name] };
}
