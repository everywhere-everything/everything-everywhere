// What a call costs: list prices in US dollars per million tokens, October 2026 (Anthropic and OpenAI
// pricing pages; Haiku for prompts up to 100K tokens). Writing to Claude's 5-minute cache costs 1.25x input;
// OpenAI's caching is automatic and writes cost nothing extra.
export const CLAUDE_MODELS = { fast: 'claude-haiku-5-5', main: 'claude-opus-5-5' } as const;
export const OPENAI_MODELS = { fast: 'gpt-6-luna', main: 'gpt-6.1-sol' } as const;

const PRICES: Record<string, { input: number; output: number; cacheRead: number; cacheWrite: number }> = {
  'claude-haiku-5-5': { input: 0.10, output: 0.50, cacheRead: 0.01, cacheWrite: 0.125 },
  'claude-opus-5-5': { input: 4.00, output: 20.00, cacheRead: 0.20, cacheWrite: 5.00 },
  'gpt-6-luna': { input: 0.10, output: 0.50, cacheRead: 0.01, cacheWrite: 0.10 },
  'gpt-6.1-sol': { input: 2.00, output: 10.00, cacheRead: 0.10, cacheWrite: 2.00 },
};

export type Tokens = { inputTokens: number; outputTokens: number; cacheReadTokens: number; cacheWriteTokens: number };

// An unknown model (a fallback, a newer release) is priced as the main Claude model, so spending is never understated.
export function modelCost(model: string, tokens: Tokens): number {
  const price = PRICES[model] ?? PRICES['claude-opus-5-5'];
  return (tokens.inputTokens * price.input + tokens.cacheWriteTokens * price.cacheWrite
    + tokens.cacheReadTokens * price.cacheRead + tokens.outputTokens * price.output) / 1_000_000;
}

// Days run from local midnight, so the cap resets overnight.
export function startOfDay(now = new Date()): Date {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}
export const daysAgo = (days: number, now = new Date()) => new Date(startOfDay(now).getTime() - days * 86_400_000);
