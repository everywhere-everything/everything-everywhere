// ChatGPT through "Sign in with ChatGPT" for open-source, locally run apps: the parent signs in once and
// usage counts against the family's ChatGPT plan instead of an API bill. OpenAI only returns the login to
// 127.0.0.1, so the parent copies that final address (which will not load) back into the setup page.
// Endpoints and parameters follow developers.openai.com/siwc (October 2026); the refresh request and the
// callback's client_id parameter are not spelled out there and are untested with a real account.
import OpenAI from 'openai';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import type { CallUsage, EngineState } from '../../../shared/protocol.ts';
import type { ChatgptSettings, Store } from '../store.ts';
import { MAX_STEPS, type Provider, type Turn, type TurnResult } from './provider.ts';
import { ESCALATE } from './tools.ts';

const AUTHORIZE = 'https://auth.openai.com/api/accounts/authorize';
const TOKEN = 'https://auth.openai.com/api/accounts/oauth/token';
const RESOURCE = 'https://api.openai.com/v1';
export const CHATGPT_REDIRECT = 'http://127.0.0.1:1455/auth/callback';
const SCOPES = 'openid profile email offline_access resource.invoke chatgpt.tokens.use.direct';
const LOGIN_MINUTES = 15;
const FAILING_MS = 5 * 60 * 1000;

const base64url = (buffer: Buffer) => buffer.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

export type Chatgpt = Provider & {
  loginUrl: () => string;
  finishLogin: (pasted: string) => Promise<void>;
  forget: () => void;
  refreshModels: () => Promise<string[]>;
};

type TokenReply = { access_token?: string; refresh_token?: string; expires_in?: number; scope?: string; error?: string; error_description?: string };

export function createChatgpt({ store, fetch: fetcher = fetch }: { store: Store; fetch?: typeof fetch }): Chatgpt {
  const pending = new Map<string, { verifier: string; at: number }>();
  let failedAt: number | undefined;

  const settings = (): ChatgptSettings => store.get('chatgpt') ?? {
    hostId: `urn:uuid:${randomUUID()}`, clientId: null, refreshToken: null, accessToken: null, expiresAt: 0, models: [], fast: '', main: '',
  };
  const save = (next: ChatgptSettings) => store.set('chatgpt', next);

  function loginUrl(): string {
    const current = settings();
    save(current); // keeps the host id stable from the first attempt
    for (const [key, value] of pending) if (Date.now() - value.at > LOGIN_MINUTES * 60_000) pending.delete(key);
    const verifier = base64url(randomBytes(48));
    const state = base64url(randomBytes(16));
    pending.set(state, { verifier, at: Date.now() });
    const params = new URLSearchParams({
      response_type: 'code', client_id: current.clientId ?? 'dynamic_agent_client', redirect_uri: CHATGPT_REDIRECT,
      scope: SCOPES, resource: RESOURCE, state, nonce: base64url(randomBytes(16)),
      code_challenge: base64url(createHash('sha256').update(verifier).digest()), code_challenge_method: 'S256',
      ext_agent_host_id: current.hostId,
    });
    if (!current.clientId) params.set('agent_name_hint', 'Machine Room');
    return `${AUTHORIZE}?${params}`;
  }

  async function exchange(body: Record<string, string>): Promise<TokenReply> {
    const response = await fetcher(TOKEN, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(body) });
    const reply = await response.json().catch(() => ({})) as TokenReply;
    if (!response.ok || !reply.access_token) throw new Error(`ChatGPT sign-in failed: ${reply.error_description ?? reply.error ?? response.status}`);
    return reply;
  }

  function keep(current: ChatgptSettings, reply: TokenReply, clientId: string) {
    if (reply.scope && !reply.scope.split(' ').includes('chatgpt.tokens.use.direct')) {
      throw new Error('ChatGPT did not allow plan usage for this sign-in.');
    }
    save({
      ...current, clientId, accessToken: reply.access_token!, refreshToken: reply.refresh_token ?? current.refreshToken,
      expiresAt: Date.now() + ((reply.expires_in ?? 3600) - 60) * 1000,
    });
  }

  async function finishLogin(pasted: string): Promise<void> {
    let url: URL;
    try { url = new URL(pasted.trim()); } catch { throw new Error('Paste the whole address from the browser\'s address bar.'); }
    const state = url.searchParams.get('state') ?? '';
    const code = url.searchParams.get('code');
    const login = pending.get(state);
    pending.delete(state);
    if (!code || !login || Date.now() - login.at > LOGIN_MINUTES * 60_000) throw new Error('That sign-in has expired or was not started here; sign in again.');
    const current = settings();
    const clientId = url.searchParams.get('client_id') ?? current.clientId;
    if (!clientId) throw new Error('ChatGPT did not return a client ID; sign in again.');
    keep(current, await exchange({
      grant_type: 'authorization_code', client_id: clientId, code, code_verifier: login.verifier, redirect_uri: CHATGPT_REDIRECT, resource: RESOURCE,
    }), clientId);
    failedAt = undefined;
    await refreshModels().catch(() => []);
  }

  async function accessToken(): Promise<string> {
    const current = settings();
    if (current.accessToken && Date.now() < current.expiresAt) return current.accessToken;
    if (!current.refreshToken || !current.clientId) throw new Error('ChatGPT is not signed in.');
    // Refresh tokens rotate: the new one replaces the old one straight away.
    keep(current, await exchange({ grant_type: 'refresh_token', refresh_token: current.refreshToken, client_id: current.clientId, resource: RESOURCE }), current.clientId);
    return settings().accessToken!;
  }

  async function refreshModels(): Promise<string[]> {
    const client = new OpenAI({ apiKey: await accessToken(), fetch: fetcher });
    const models: string[] = [];
    for await (const model of client.models.list()) {
      // The plan lists its models with `visibility: "list"` and a `slug` to pass as `model`.
      const entry = model as unknown as { id: string; slug?: string; visibility?: string };
      if (entry.visibility === undefined || entry.visibility === 'list') models.push(entry.slug ?? entry.id);
    }
    const current = settings();
    save({ ...current, models, fast: models.includes(current.fast) ? current.fast : models[0] ?? '', main: models.includes(current.main) ? current.main : models[0] ?? '' });
    return models;
  }

  const state = (): EngineState => {
    const current = store.get('chatgpt');
    if (!current?.refreshToken) return 'not-set-up';
    return failedAt && Date.now() - failedAt < FAILING_MS ? 'failing' : 'ready';
  };

  async function turn({ layer, system, history, tools, onText, runTool }: Turn): Promise<TurnResult> {
    const current = settings();
    const model = layer === 1 ? current.fast : current.main;
    if (!model) throw new Error('No ChatGPT model chosen yet: reload the models on the setup page.');
    const client = new OpenAI({ apiKey: await accessToken(), fetch: fetcher });
    const definitions: OpenAI.Responses.FunctionTool[] = tools.map(tool => ({
      type: 'function', name: tool.name, description: tool.description, parameters: tool.schema, strict: true,
    }));
    const input: OpenAI.Responses.ResponseInputItem[] = history.map(item => ({ role: item.role, content: item.text }));
    const usage: CallUsage[] = [];
    let text = '';
    try {
      for (let step = 0; step < MAX_STEPS; step++) {
        // The plan flow requires streaming and store: false, so every step resends the turn so far.
        const stream = await client.responses.create({ model, instructions: system, input, tools: definitions, store: false, stream: true });
        let done: OpenAI.Responses.Response | undefined;
        for await (const event of stream) {
          if (event.type === 'response.output_text.delta') { text += event.delta; onText(event.delta); }
          if (event.type === 'response.completed') done = event.response;
          if (event.type === 'response.failed' || event.type === 'response.incomplete') {
            throw new Error(`ChatGPT: ${event.response.error?.code ?? event.response.incomplete_details?.reason ?? 'the answer failed'}`);
          }
        }
        if (!done) throw new Error('ChatGPT stopped before finishing.');
        usage.push({
          provider: 'chatgpt', model, layer, inputTokens: done.usage?.input_tokens ?? 0, outputTokens: done.usage?.output_tokens ?? 0,
          cacheReadTokens: done.usage?.input_tokens_details?.cached_tokens ?? 0, cacheWriteTokens: 0, costUsd: 0,
        });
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
      failedAt = undefined;
      return { text, usage };
    } catch (error) {
      failedAt = Date.now();
      throw error;
    }
  }

  return {
    state, turn, loginUrl, finishLogin, refreshModels,
    forget: () => { const current = store.get('chatgpt'); if (current) save({ ...current, accessToken: null, refreshToken: null, expiresAt: 0 }); },
  };
}
