// The gamekeeper: the parent's chat partner in the director, answering in layers so most questions cost
// little or nothing. Layer 0 handles plain commands without a model; layer 1 is a fast model with the
// game tools, which hands harder requests to layer 2, the main model, which may also administer the Pi.
// Every call is recorded with its tokens and cost, and a daily cap stops paid calls for the rest of the day.
// Claude and OpenAI are both reached with API keys; the parent chooses which is asked first.
import { randomUUID } from 'node:crypto';
import type { CallUsage, ChatEntry, GamekeeperEvent, GamekeeperProvider, GamekeeperStatus, UsageTotals } from '../../../shared/protocol.ts';
import type { GamekeeperSettings, Store } from '../store.ts';
import type { Helper } from '../helper.ts';
import { answerLocally } from './local.ts';
import { daysAgo, startOfDay, CLAUDE_MODELS, OPENAI_MODELS } from './pricing.ts';
import type { Provider, Turn } from './provider.ts';
import { toolsFor, type ToolContext } from './tools.ts';

export const DEFAULT_SETTINGS: GamekeeperSettings = { provider: 'claude', dailyCapEur: 2, eurPerUsd: 0.86 };
const HISTORY = 16;
const CONFIRM_MS = 2 * 60 * 1000;
export const MAX_QUESTION = 1500;

const RULES = `Answer briefly, in the parent's language (Dutch or English). Use the tools to look and act rather than guessing. \
Players are known only by number: never ask for or repeat children's names or personal details.`;
// Fixed text, so the provider's prompt cache can reuse it on every turn.
export const SYSTEM: Record<1 | 2, string> = {
  1: `You are the gamekeeper of the Machine Room, a family game room where a Raspberry Pi runs games on the TV \
(Platformer, Firefly Jar, and Cockpit, a spacecraft game). You talk with a parent in the director's chat. ${RULES} \
If a request needs planning, more than a few sentences of creative writing, troubleshooting, or anything done on the Pi itself, \
call escalate instead of answering.`,
  2: `You are the gamekeeper of the Machine Room, a family game room where a Raspberry Pi runs games on the TV \
(Platformer, Firefly Jar, and Cockpit, a spacecraft game). You talk with a parent in the director's chat. ${RULES} \
You may administer the Pi with the pi tool. Restarts, reboot and shutdown are confirmed by the parent in the chat itself, \
so do not ask for permission in your text first. Only the Pi and the TV are required; other devices are optional.`,
};

export type Gamekeeper = {
  ask: (text: string) => void;
  confirm: (id: string, decision: 'yes' | 'no') => void;
  history: () => ChatEntry[];
  clear: () => void;
  status: () => Promise<GamekeeperStatus>;
};

export function createGamekeeper({ store, claude, openai, helper, context, emit }: {
  store: Store; claude: Provider; openai: Provider; helper: Helper;
  context: Omit<ToolContext, 'confirm' | 'helper'>;
  emit: (event: GamekeeperEvent) => void;
}): Gamekeeper {
  const settings = () => ({ ...DEFAULT_SETTINGS, ...store.get('gamekeeper') });
  const waiting = new Map<string, (decision: boolean) => void>();
  let busy = false;

  const publish = (entry: ChatEntry) => { store.saveChat(entry); emit({ kind: 'entry', entry }); };
  const entry = (role: ChatEntry['role'], text: string, extra: Partial<ChatEntry> = {}): ChatEntry =>
    ({ id: randomUUID(), at: new Date().toISOString(), role, text, ...extra });
  const spentTodayEur = () => store.usageSince(startOfDay()).costUsd * settings().eurPerUsd;

  async function confirm(question: string): Promise<boolean> {
    const asked = entry('action', question, { confirm: { state: 'waiting' } });
    publish(asked);
    const decision = await new Promise<boolean | 'expired'>(resolve => {
      const timer = setTimeout(() => { waiting.delete(asked.id); resolve('expired'); }, CONFIRM_MS);
      waiting.set(asked.id, yes => { clearTimeout(timer); waiting.delete(asked.id); resolve(yes); });
    });
    publish({ ...asked, confirm: { state: decision === 'expired' ? 'expired' : decision ? 'yes' : 'no' } });
    return decision === true;
  }

  // Which provider answers: the chosen one first, the other when it is not set up or is failing.
  // Both are paid per use, so today's cap covers both together.
  function chooseProvider(): { name: GamekeeperProvider; provider: Provider } | { refusal: string } {
    const { provider, dailyCapEur } = settings();
    const providers = { claude, openai };
    const order: GamekeeperProvider[] = provider === 'openai' ? ['openai', 'claude'] : ['claude', 'openai'];
    const usable = order.filter(name => providers[name].state() !== 'not-set-up');
    if (!usable.length) return { refusal: 'The gamekeeper has no model yet: add a Claude or OpenAI key on the setup page. Plain commands like "start", "stop" or "cockpit" work already.' };
    if (spentTodayEur() >= dailyCapEur) return { refusal: `Today's AI budget (€${dailyCapEur.toFixed(2)}) is spent. Plain commands like "start", "stop" or "cockpit" still work; the budget resets at midnight.` };
    const name = usable.find(item => providers[item].state() === 'ready') ?? usable[0];
    return { name, provider: providers[name] };
  }

  function conversation(): Turn['history'] {
    const turns: Turn['history'] = [];
    for (const item of store.chat(HISTORY)) {
      if (item.role !== 'parent' && item.role !== 'gamekeeper') continue;
      const role = item.role === 'parent' ? 'user' : 'assistant';
      const last = turns.at(-1);
      if (last?.role === role) last.text += `\n${item.text}`; else turns.push({ role, text: item.text });
    }
    while (turns[0]?.role === 'assistant') turns.shift();
    return turns;
  }

  function record(usage: CallUsage[]) { for (const call of usage) store.recordUsage(call); }

  async function answer(question: string) {
    const local = answerLocally(question);
    if (local) {
      const text = 'describe' in local ? await context.describe() : local.reply;
      if (!('describe' in local)) for (const command of local.commands) context.apply(command);
      const usage: CallUsage[] = [{ provider: 'local', model: 'none', layer: 0, purpose: 'chat', inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0, costUsd: 0 }];
      record(usage);
      publish(entry('gamekeeper', text, { usage }));
      return;
    }
    const choice = chooseProvider();
    if ('refusal' in choice) { publish(entry('notice', choice.refusal)); return; }
    const reply = entry('gamekeeper', '');
    const tools: ToolContext = { ...context, helper, confirm };
    const runTool = async (name: string, input: Record<string, unknown>) => {
      const tool = toolsFor(2).find(item => item.name === name);
      if (!tool) return `There is no tool called ${name}.`;
      try { return await tool.run(input, tools); } catch (error) { return `The tool failed: ${error instanceof Error ? error.message : error}`; }
    };
    const onText = (delta: string) => emit({ kind: 'delta', id: reply.id, text: delta });
    const history = conversation();
    const usage: CallUsage[] = [];
    const first = await choice.provider.turn({ layer: 1, system: SYSTEM[1], history, tools: toolsFor(1), onText, runTool });
    usage.push(...first.usage);
    let text = first.text;
    if (first.escalated !== undefined) {
      // Check the cap again: the main model costs twenty to forty times more than the fast one.
      if (spentTodayEur() + usage.reduce((sum, call) => sum + call.costUsd, 0) * settings().eurPerUsd >= settings().dailyCapEur) {
        text += `${text ? '\n' : ''}This needs the main model, but today's budget is spent.`;
      } else {
        onText(text ? '\n' : '');
        const second = await choice.provider.turn({ layer: 2, system: SYSTEM[2], history, tools: toolsFor(2), onText, runTool });
        usage.push(...second.usage);
        text = `${text ? `${text}\n` : ''}${second.text}`;
      }
    }
    record(usage);
    publish({ ...reply, at: new Date().toISOString(), text: text.trim() || 'Done.', usage });
    if (spentTodayEur() >= settings().dailyCapEur) {
      context.note('gamekeeper', `Gamekeeper: today's budget of €${settings().dailyCapEur.toFixed(2)} is spent`);
    }
  }

  function totals(since: Date): UsageTotals { return store.usageSince(since); }

  return {
    ask(text) {
      const question = text.trim().slice(0, MAX_QUESTION);
      if (!question) return;
      publish(entry('parent', question));
      if (busy) { publish(entry('notice', 'Still working on the last question; ask again in a moment.')); return; }
      busy = true;
      emit({ kind: 'busy', busy });
      void answer(question)
        .catch(error => publish(entry('notice', `The gamekeeper ran into a problem: ${error instanceof Error ? error.message : error}`)))
        .finally(() => { busy = false; emit({ kind: 'busy', busy }); });
    },
    confirm(id, decision) { waiting.get(id)?.(decision === 'yes'); },
    history: () => store.chat(100),
    clear: () => store.clearChat(),
    async status() {
      const current = settings();
      return {
        provider: current.provider, claude: claude.state(), openai: openai.state(),
        helper: (await helper.available()) ? 'ready' : 'missing',
        models: { claude: { ...CLAUDE_MODELS }, openai: { ...OPENAI_MODELS } },
        dailyCapEur: current.dailyCapEur, eurPerUsd: current.eurPerUsd,
        today: totals(startOfDay()), week: totals(daysAgo(6)), month: totals(daysAgo(29)),
        byModel: store.usageByModel(daysAgo(29)),
        keyEndings: { claude: store.get('anthropic')?.apiKey.slice(-4) ?? null, openai: store.get('openai')?.apiKey.slice(-4) ?? null },
        byPurpose: store.usageByPurpose(daysAgo(29)),
      };
    },
  };
}
