// What a call costs. Anthropic list prices in US dollars per million tokens (October 2026, prompts up to
// 100K tokens for Haiku). Writing to the 5-minute cache costs 1.25x input; reading from it 0.1x.
// The ChatGPT plan is not billed per call: it counts against the family's ChatGPT limits instead.
export const CLAUDE_MODELS = { fast: 'claude-haiku-5-5', main: 'claude-opus-5-5' } as const;

const PRICES: Record<string, { input: number; output: number; cacheRead: number }> = {
  'claude-haiku-5-5': { input: 0.10, output: 0.50, cacheRead: 0.01 },
  'claude-opus-5-5': { input: 4.00, output: 20.00, cacheRead: 0.20 },
};

export type Tokens = { inputTokens: number; outputTokens: number; cacheReadTokens: number; cacheWriteTokens: number };

export function claudeCost(model: string, tokens: Tokens): number {
  const price = PRICES[model];
  if (!price) return 0;
  return (tokens.inputTokens * price.input + tokens.cacheWriteTokens * price.input * 1.25
    + tokens.cacheReadTokens * price.cacheRead + tokens.outputTokens * price.output) / 1_000_000;
}

// Days run from local midnight, so the cap resets overnight.
export function startOfDay(now = new Date()): Date {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}
export const daysAgo = (days: number, now = new Date()) => new Date(startOfDay(now).getTime() - days * 86_400_000);
