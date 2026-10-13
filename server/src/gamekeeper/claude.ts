// Claude through the Anthropic API with an API key.
// Layer 1 is Claude Haiku 5.5 at low effort; layer 2 is Claude Opus 5.5 at medium effort, with Anthropic's
// server-side refusal fallback. The system prompt and tools are cached, so repeat turns cost a tenth.
import Anthropic from '@anthropic-ai/sdk';
import type { CallUsage, EngineState } from '../../../shared/protocol.ts';
import { CLAUDE_MODELS, modelCost } from './pricing.ts';
import { MAX_STEPS, type JsonRequest, type JsonResult, type Provider, type Turn, type TurnResult } from './provider.ts';
import { ESCALATE } from './tools.ts';

// After an error, the provider shows as failing for this long.
const FAILING_MS = 5 * 60 * 1000;

export function createClaude({ apiKey, client: makeClient = key => new Anthropic({ apiKey: key }) }: {
  apiKey: () => string | undefined;
  client?: (key: string) => Anthropic;
}): Provider {
  let failedAt: number | undefined;
  let cached: { key: string; client: Anthropic } | undefined;
  const clientFor = (key: string) => {
    if (cached?.key !== key) { cached = { key, client: makeClient(key) }; failedAt = undefined; }
    return cached.client;
  };

  const state = (): EngineState => (!apiKey() ? 'not-set-up' : failedAt && Date.now() - failedAt < FAILING_MS ? 'failing' : 'ready');

  async function turn({ layer, system, history, tools, onText, runTool }: Turn): Promise<TurnResult> {
    const key = apiKey();
    if (!key) throw new Error('Claude is not set up.');
    const client = clientFor(key);
    const model = layer === 1 ? CLAUDE_MODELS.fast : CLAUDE_MODELS.main;
    const definitions: Anthropic.Beta.BetaTool[] = tools.map((tool, i) => ({
      name: tool.name, description: tool.description, input_schema: tool.schema, strict: true,
      // Inputs stream as they are written; each tool checks its own input before acting.
      eager_input_streaming: true,
      // One breakpoint after the last tool caches every tool definition.
      ...(i === tools.length - 1 ? { cache_control: { type: 'ephemeral' as const } } : {}),
    }));
    const messages: Anthropic.Beta.BetaMessageParam[] = history.map(item => ({ role: item.role, content: item.text }));
    const usage: CallUsage[] = [];
    let text = '';
    try {
      for (let step = 0; step < MAX_STEPS; step++) {
        const stream = client.beta.messages.stream({
          model, max_tokens: 16000,
          system: [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }],
          tools: definitions, messages,
          output_config: { effort: layer === 1 ? 'low' : 'medium' },
          ...(layer === 2 ? { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' as const } : {}),
        });
        stream.on('text', delta => { text += delta; onText(delta); });
        let message: Anthropic.Beta.BetaMessage;
        try {
          message = await stream.finalMessage();
        } catch (caught) {
          // Only an unparseable streamed tool input is worth one more try; API errors go up.
          if (caught instanceof Anthropic.APIError || step === MAX_STEPS - 1) throw caught;
          continue;
        }
        const tokens = {
          inputTokens: message.usage.input_tokens, outputTokens: message.usage.output_tokens,
          cacheReadTokens: message.usage.cache_read_input_tokens ?? 0, cacheWriteTokens: message.usage.cache_creation_input_tokens ?? 0,
        };
        // A fallback may have answered: price it as the model that did.
        usage.push({ provider: 'claude', model: message.model, layer, purpose: 'chat', ...tokens, costUsd: modelCost(message.model, tokens) });
        if (message.stop_reason === 'refusal') return { text: text || 'I can\'t help with that one.', usage };
        const calls = message.content.filter((block): block is Anthropic.Beta.BetaToolUseBlock => block.type === 'tool_use');
        if (calls.length === 0) break;
        if (message.stop_reason === 'max_tokens') throw new Error('The answer was cut off.');
        const escalation = calls.find(call => call.name === ESCALATE);
        if (escalation) return { text, usage, escalated: String((escalation.input as { reason?: unknown }).reason ?? '') };
        messages.push({ role: 'assistant', content: message.content });
        const results: Anthropic.Beta.BetaToolResultBlockParam[] = [];
        for (const call of calls) {
          const input = typeof call.input === 'object' && call.input !== null ? call.input as Record<string, unknown> : {};
          results.push({ type: 'tool_result', tool_use_id: call.id, content: await runTool(call.name, input) });
        }
        messages.push({ role: 'user', content: results });
        text += text && !text.endsWith('\n') ? '\n' : '';
      }
      failedAt = undefined;
      return { text, usage };
    } catch (error) {
      failedAt = Date.now();
      throw error;
    }
  }

  // One JSON answer that must match `schema`, for the storyteller; the system prompt is cached.
  async function json({ layer, system, prompt, schema, purpose }: JsonRequest): Promise<JsonResult> {
    const key = apiKey();
    if (!key) throw new Error('Claude is not set up.');
    const model = layer === 1 ? CLAUDE_MODELS.fast : CLAUDE_MODELS.main;
    try {
      const message = await clientFor(key).beta.messages.stream({
        model, max_tokens: 16000,
        system: [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }],
        messages: [{ role: 'user', content: prompt }],
        output_config: { effort: layer === 1 ? 'low' : 'medium', format: { type: 'json_schema', schema } },
        ...(layer === 2 ? { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' as const } : {}),
      }).finalMessage();
      const tokens = {
        inputTokens: message.usage.input_tokens, outputTokens: message.usage.output_tokens,
        cacheReadTokens: message.usage.cache_read_input_tokens ?? 0, cacheWriteTokens: message.usage.cache_creation_input_tokens ?? 0,
      };
      const usage: CallUsage[] = [{ provider: 'claude', model: message.model, layer, purpose, ...tokens, costUsd: modelCost(message.model, tokens) }];
      if (message.stop_reason === 'refusal') return { value: null, usage };
      const text = message.content.flatMap(block => (block.type === 'text' ? [block.text] : [])).join('');
      failedAt = undefined;
      return { value: JSON.parse(text || 'null'), usage };
    } catch (error) {
      failedAt = Date.now();
      throw error;
    }
  }

  return { state, turn, json };
}
