// What a model provider does for the gamekeeper: run one layer's turn, with tools, streaming its words.
import type { CallUsage, EngineState } from '../../../shared/protocol.ts';
import type { ToolDef } from './tools.ts';

export type Turn = {
  layer: 1 | 2;
  system: string;
  // The conversation so far, as plain text; tool calls stay inside the turn that made them.
  history: { role: 'user' | 'assistant'; text: string }[];
  tools: ToolDef[];
  onText: (delta: string) => void;
  runTool: (name: string, input: Record<string, unknown>) => Promise<string>;
};
export type TurnResult = { text: string; usage: CallUsage[]; escalated?: string };
export type Provider = { state: () => EngineState; turn: (turn: Turn) => Promise<TurnResult> };

// A turn may call tools this many times before it is cut short.
export const MAX_STEPS = 8;
