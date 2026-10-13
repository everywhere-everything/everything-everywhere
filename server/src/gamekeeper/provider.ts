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
// One answer as JSON that matches a schema, without tools: the storyteller's plans and moves.
export type JsonRequest = { layer: 1 | 2; system: string; prompt: string; schema: Record<string, unknown>; name: string; purpose: CallUsage['purpose'] };
export type JsonResult = { value: unknown; usage: CallUsage[] };
export type Provider = { state: () => EngineState; turn: (turn: Turn) => Promise<TurnResult>; json: (request: JsonRequest) => Promise<JsonResult> };

// A turn may call tools this many times before it is cut short.
export const MAX_STEPS = 8;
