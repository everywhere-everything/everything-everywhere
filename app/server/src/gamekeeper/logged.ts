// Wraps a provider so every JSON call (storyteller, art director, designer, world builder) is written to the
// activity log with what was asked and what came back. The parent's chat is already on screen and is not repeated.
import type { Provider } from './provider.ts';

export type CallLogger = (message: string, detail: string) => void;

export function logged(provider: Provider, log: CallLogger): Provider {
  return {
    ...provider,
    json: async request => {
      const label = `${request.purpose}/${request.name}`;
      try {
        const result = await provider.json(request);
        const used = result.usage.map(call => call.model).join(', ');
        log(`Model call ${label}${used ? ` (${used})` : ''}`, `Prompt:\n${request.prompt}\n\nAnswer:\n${JSON.stringify(result.value, null, 2)}`);
        return result;
      } catch (error) {
        log(`Model call ${label} failed`, `Prompt:\n${request.prompt}\n\nError: ${error instanceof Error ? error.message : error}`);
        throw error;
      }
    },
  };
}
