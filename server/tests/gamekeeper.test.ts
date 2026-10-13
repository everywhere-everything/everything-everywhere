import test from 'node:test';
import assert from 'node:assert/strict';
import { createGamekeeper, SYSTEM } from '../src/gamekeeper/gamekeeper.ts';
import { answerLocally } from '../src/gamekeeper/local.ts';
import { modelCost } from '../src/gamekeeper/pricing.ts';
import { createClaude } from '../src/gamekeeper/claude.ts';
import { TOOLS, toolsFor } from '../src/gamekeeper/tools.ts';
import { openStore, type Store } from '../src/store.ts';
import type { Provider, Turn, TurnResult } from '../src/gamekeeper/provider.ts';
import type { Helper, HelperAction } from '../src/helper.ts';
import type { CallUsage, ChatEntry, Command, EngineState, GamekeeperEvent } from '../../shared/protocol.ts';

const usage = (layer: 1 | 2, costUsd: number): CallUsage => ({
  provider: 'claude', model: layer === 1 ? 'claude-haiku-5-5' : 'claude-opus-5-5', layer, purpose: 'chat', inputTokens: 100, outputTokens: 20, cacheReadTokens: 0, cacheWriteTokens: 0, costUsd,
});

// A pretend provider that plays back scripted turns and records what it was asked.
function scripted(turns: ((turn: Turn) => Promise<TurnResult>)[], state: EngineState = 'ready'): Provider & { asked: Turn[] } {
  const asked: Turn[] = [];
  return {
    asked, state: () => state, turn: async turn => { asked.push(turn); return turns[asked.length - 1](turn); },
    json: async () => { throw new Error('not scripted'); },
  };
}

function offline(): Provider {
  return { state: () => 'not-set-up', turn: async () => { throw new Error('no key'); }, json: async () => { throw new Error('no key'); } };
}

function helperRecording(ran: HelperAction[]): Helper {
  return { available: async () => true, run: async action => { ran.push(action); return { ok: true, output: `${action} ok` }; } };
}

// Builds a gamekeeper and waits until it has answered.
async function keeper(store: Store, claude: Provider, { openai = offline(), helper = helperRecording([]), applied = [] as Command[], onEvent = (_event: GamekeeperEvent) => {} } = {}) {
  let idle: () => void = () => {};
  const keeperInstance = createGamekeeper({
    store, claude, openai, helper,
    context: { apply: command => applied.push(command), describe: async () => 'Game: cockpit. Players with a name: 2 of 4.', activity: () => [], note: () => {} },
    emit: event => { onEvent(event); if (event.kind === 'busy' && !event.busy) idle(); },
  });
  const ask = (text: string) => new Promise<ChatEntry[]>(resolve => { idle = () => resolve(store.chat(100)); keeperInstance.ask(text); });
  return { keeper: keeperInstance, ask };
}

test('plain commands are answered without a model, at no cost', async () => {
  const store = openStore(':memory:');
  const claude = scripted([]);
  const applied: Command[] = [];
  const { ask } = await keeper(store, claude, { applied });

  const chat = await ask('Start het spel!');

  assert.deepEqual(applied, [{ type: 'start' }]);
  assert.equal(claude.asked.length, 0);
  assert.equal(chat.at(-1)?.text, 'Round started.');
  assert.deepEqual(store.usageSince(new Date(0)).byLayer, { 0: 1, 1: 0, 2: 0 });
});

test('the local layer recognises games and music in Dutch and English', () => {
  const answers = ['kies cockpit', 'play firefly jar', 'muziek uit', 'what is the meaning of life'].map(answerLocally);

  assert.deepEqual(answers.map(answer => (answer && 'commands' in answer ? answer.commands : answer)), [
    [{ type: 'select-game', game: 'cockpit' }], [{ type: 'select-game', game: 'firefly' }], [{ type: 'music-pause' }], undefined,
  ]);
});

test('the fast model answers with tools, and its cost is recorded', async () => {
  const store = openStore(':memory:');
  const claude = scripted([async turn => {
    const result = await turn.runTool('cockpit', { action: 'break' });
    turn.onText('Broken!');
    return { text: `Broken! (${result})`, usage: [usage(1, 0.0002)] };
  }]);
  const applied: Command[] = [];
  const { ask } = await keeper(store, claude, { applied });

  const chat = await ask('Make the engine break for a laugh');

  assert.equal(claude.asked[0].layer, 1);
  assert.equal(claude.asked[0].system, SYSTEM[1]);
  assert.equal(claude.asked[0].tools.some(tool => tool.name === 'pi'), false);
  assert.deepEqual(applied, [{ type: 'cockpit-break' }]);
  assert.equal(chat.at(-1)?.usage?.[0].costUsd, 0.0002);
  assert.equal(store.usageSince(new Date(0)).costUsd, 0.0002);
});

test('a request the fast model cannot handle goes to the main model, with the Pi tools', async () => {
  const store = openStore(':memory:');
  const claude = scripted([
    async () => ({ text: '', usage: [usage(1, 0.0001)], escalated: 'needs the Pi' }),
    async () => ({ text: 'The TV service is running.', usage: [usage(2, 0.01)] }),
  ]);
  const { ask } = await keeper(store, claude);

  const chat = await ask('Why is the TV black?');

  assert.deepEqual(claude.asked.map(turn => turn.layer), [1, 2]);
  assert.equal(claude.asked[1].tools.some(tool => tool.name === 'pi'), true);
  assert.equal(claude.asked[1].tools.some(tool => tool.name === 'escalate'), false);
  assert.equal(chat.at(-1)?.text, 'The TV service is running.');
  assert.deepEqual(store.usageSince(new Date(0)).byLayer, { 0: 0, 1: 1, 2: 1 });
});

test('a reboot waits for the parent, and nothing happens on no', async () => {
  const store = openStore(':memory:');
  const ran: HelperAction[] = [];
  const decisions: ('yes' | 'no')[] = ['no', 'yes'];
  const claude = scripted([0, 1].map(() => async (turn: Turn) => ({ text: await turn.runTool('pi', { action: 'reboot' }), usage: [usage(2, 0.01)] })));
  const instance: { confirm?: (id: string, decision: 'yes' | 'no') => void } = {};
  const { keeper: gamekeeper, ask } = await keeper(store, claude, {
    helper: helperRecording(ran),
    onEvent: event => { if (event.kind === 'entry' && event.entry.confirm?.state === 'waiting') setImmediate(() => instance.confirm!(event.entry.id, decisions.shift()!)); },
  });
  instance.confirm = gamekeeper.confirm;

  const declined = await ask('Reboot the Pi please');
  const accepted = await ask('Reboot the Pi now');

  assert.equal(declined.at(-1)?.text, 'The parent declined reboot.');
  assert.match(accepted.at(-1)?.text ?? '', /reboot ok/);
  assert.deepEqual(ran, ['reboot']);
});

test("once today's cap is spent, Claude is not called again", async () => {
  const store = openStore(':memory:');
  store.set('gamekeeper', { provider: 'claude', dailyCapEur: 0.01, eurPerUsd: 1 });
  store.recordUsage(usage(2, 0.02));
  const claude = scripted([]);
  const { ask } = await keeper(store, claude);

  const chat = await ask('Tell me a story about a fox');

  assert.equal(claude.asked.length, 0);
  assert.equal(chat.at(-1)?.role, 'notice');
  assert.match(chat.at(-1)?.text ?? '', /budget/);
});

test('status reports players by count, never by name', async () => {
  const store = openStore(':memory:');
  const claude = scripted([async turn => ({ text: await turn.runTool('get_status', {}), usage: [usage(1, 0)] })]);
  const { ask } = await keeper(store, claude);

  const chat = await ask('How are things going over there?');

  assert.match(chat.at(-1)?.text ?? '', /Players with a name: 2 of 4/);
});

test('Claude Opus 5.5 costs $4 in and $20 out per million tokens, with cheap cache reads', () => {
  const cost = modelCost('claude-opus-5-5', { inputTokens: 1_000_000, outputTokens: 100_000, cacheReadTokens: 1_000_000, cacheWriteTokens: 0 });

  assert.equal(Number(cost.toFixed(4)), 4 + 2 + 0.2);
});

test('the Claude provider caches the prompt and tools, and stops at an escalation', async () => {
  const requests: Record<string, unknown>[] = [];
  const message = {
    model: 'claude-haiku-5-5', stop_reason: 'tool_use',
    content: [{ type: 'tool_use', id: 't1', name: 'escalate', input: { reason: 'creative' } }],
    usage: { input_tokens: 50, output_tokens: 10, cache_read_input_tokens: 900, cache_creation_input_tokens: 0 },
  };
  const fakeClient = { beta: { messages: { stream: (request: Record<string, unknown>) => {
    requests.push(request);
    return { on: () => {}, finalMessage: async () => message };
  } } } };
  const claude = createClaude({ apiKey: () => 'sk-ant-test', client: () => fakeClient as never });

  const result = await claude.turn({ layer: 1, system: SYSTEM[1], history: [{ role: 'user', text: 'Write a poem' }], tools: toolsFor(1), onText: () => {}, runTool: async () => '' });

  const tools = requests[0].tools as { cache_control?: unknown }[];
  assert.equal(requests[0].model, 'claude-haiku-5-5');
  assert.deepEqual((requests[0].system as { cache_control: unknown }[])[0].cache_control, { type: 'ephemeral' });
  assert.deepEqual(tools.at(-1)?.cache_control, { type: 'ephemeral' });
  assert.equal(result.escalated, 'creative');
  assert.equal(result.usage[0].cacheReadTokens, 900);
});

test('OpenAI answers when Claude has no key, and the cap covers both', async () => {
  const store = openStore(':memory:');
  const openai = scripted([async () => ({ text: 'Hallo!', usage: [{ ...usage(1, 0.001), provider: 'openai', model: 'gpt-6-luna' }] })]);
  const { ask } = await keeper(store, offline(), { openai });

  const chat = await ask('Say hello to the family');
  store.set('gamekeeper', { provider: 'openai', dailyCapEur: 0.0001, eurPerUsd: 1 });
  const capped = await ask('And again');

  assert.equal(chat.at(-1)?.text, 'Hallo!');
  assert.equal(openai.asked.length, 1);
  assert.match(capped.at(-1)?.text ?? '', /budget/);
});

test('GPT-6 Luna is priced like Haiku 5.5, and an unknown model is priced as Opus 5.5', () => {
  const tokens = { inputTokens: 1_000_000, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 };

  assert.equal(modelCost('gpt-6-luna', tokens), 0.1);
  assert.equal(modelCost('some-new-model', tokens), 4);
});

// Strict tool schemas on the Claude API refuse numeric and length limits; the tools check ranges themselves.
test('tool schemas use only keywords the model APIs accept', () => {
  const refused = ['minimum', 'maximum', 'exclusiveMinimum', 'exclusiveMaximum', 'multipleOf', 'minLength', 'maxLength', 'minItems', 'maxItems'];
  const found: string[] = [];
  const walk = (value: unknown, at: string) => {
    if (typeof value !== 'object' || value === null) return;
    for (const [key, child] of Object.entries(value)) {
      if (refused.includes(key) && at.split('.').at(-1) !== 'properties') found.push(`${at}.${key}`);
      walk(child, `${at}.${key}`);
    }
  };

  for (const tool of TOOLS) walk(tool.schema, tool.name);

  assert.deepEqual(found, []);
});
