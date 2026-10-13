// OpenAI through the Responses API with an API key, paid per use like Claude. Layer 1 is GPT-6 Luna,
// layer 2 GPT-6.1 Sol. Responses are not stored at OpenAI (`store: false`), so each tool step resends
// the turn so far; a fixed cache key per layer lets OpenAI's automatic prompt caching reuse the prefix.
import OpenAI from 'openai';
import type { CallUsage, EngineState } from '../../../shared/protocol.ts';
import { OPENAI_MODELS, modelCost } from './pricing.ts';
import { MAX_STEPS, type JsonRequest, type JsonResult, type Provider, type Turn, type TurnResult } from './provider.ts';
import { ESCALATE } from './tools.ts';

const FAILING_MS = 5 * 60 * 1000;

export function createOpenai({ apiKey, client: makeClient = key => new OpenAI({ apiKey: key }) }: {
  apiKey: () => string | undefined;
  client?: (key: string) => OpenAI;
}): Provider {
  let failedAt: number | undefined;
  let cached: { key: string; client: OpenAI } | undefined;
  const clientFor = (key: string) => {
    if (cached?.key !== key) { cached = { key, client: makeClient(key) }; failedAt = undefined; }
    return cached.client;
  };
  const state = (): EngineState => (!apiKey() ? 'not-set-up' : failedAt && Date.now() - failedAt < FAILING_MS ? 'failing' : 'ready');

  function usageOf(response: OpenAI.Responses.Response, model: string, layer: 1 | 2, purpose: CallUsage['purpose']): CallUsage {
    // OpenAI counts cached tokens inside input_tokens; split them out to price them like Claude's.
    const cachedTokens = response.usage?.input_tokens_details?.cached_tokens ?? 0;
    const tokens = {
      inputTokens: (response.usage?.input_tokens ?? 0) - cachedTokens, outputTokens: response.usage?.output_tokens ?? 0,
      cacheReadTokens: cachedTokens, cacheWriteTokens: 0,
    };
    return { provider: 'openai', model, layer, purpose, ...tokens, costUsd: modelCost(model, tokens) };
  }

  async function guarded<T>(work: (client: OpenAI) => Promise<T>): Promise<T> {
    const key = apiKey();
    if (!key) throw new Error('OpenAI is not set up.');
    try {
      const result = await work(clientFor(key));
      failedAt = undefined;
      return result;
    } catch (error) {
      failedAt = Date.now();
      throw error;
    }
  }

  async function turn({ layer, system, history, tools, onText, runTool }: Turn): Promise<TurnResult> {
    const model = layer === 1 ? OPENAI_MODELS.fast : OPENAI_MODELS.main;
    const definitions: OpenAI.Responses.FunctionTool[] = tools.map(tool => ({
      type: 'function', name: tool.name, description: tool.description, parameters: tool.schema, strict: true,
    }));
    const input: OpenAI.Responses.ResponseInputItem[] = history.map(item => ({ role: item.role, content: item.text }));
    return guarded(async client => {
      const usage: CallUsage[] = [];
      let text = '';
      for (let step = 0; step < MAX_STEPS; step++) {
        const stream = await client.responses.create({
          model, instructions: system, input, tools: definitions, store: false, stream: true, prompt_cache_key: `machine-room-chat-${layer}`,
        });
        let done: OpenAI.Responses.Response | undefined;
        for await (const event of stream) {
          if (event.type === 'response.output_text.delta') { text += event.delta; onText(event.delta); }
          if (event.type === 'response.completed') done = event.response;
          if (event.type === 'response.failed' || event.type === 'response.incomplete') {
            throw new Error(`OpenAI: ${event.response.error?.message ?? event.response.incomplete_details?.reason ?? 'the answer failed'}`);
          }
        }
        if (!done) throw new Error('OpenAI stopped before finishing.');
        usage.push(usageOf(done, model, layer, 'chat'));
        const calls = done.output.filter((item): item is OpenAI.Responses.ResponseFunctionToolCall => item.type === 'function_call');
        if (calls.length === 0) break;
        const escalation = calls.find(call => call.name === ESCALATE);
        if (escalation) return { text, usage, escalated: (JSON.parse(escalation.arguments || '{}') as { reason?: string }).reason ?? '' };
        for (const call of calls) {
          let parsed: Record<string, unknown> = {};
          try { parsed = JSON.parse(call.arguments || '{}'); } catch { /* the tool reports the bad input */ }
          input.push({ type: 'function_call', call_id: call.call_id, name: call.name, arguments: call.arguments });
          input.push({ type: 'function_call_output', call_id: call.call_id, output: await runTool(call.name, parsed) });
        }
        text += text && !text.endsWith('\n') ? '\n' : '';
      }
      return { text, usage };
    });
  }

  // One JSON answer that must match `schema`, for the storyteller.
  async function json({ layer, system, prompt, schema, name, purpose }: JsonRequest): Promise<JsonResult> {
    const model = layer === 1 ? OPENAI_MODELS.fast : OPENAI_MODELS.main;
    return guarded(async client => {
      const response = await client.responses.create({
        model, instructions: system, input: prompt, store: false, prompt_cache_key: `machine-room-${name}-${layer}`,
        text: { format: { type: 'json_schema', name, schema, strict: true } },
      });
      return { value: JSON.parse(response.output_text || '{}'), usage: [usageOf(response, model, layer, purpose)] };
    });
  }

  return { state, turn, json };
}
