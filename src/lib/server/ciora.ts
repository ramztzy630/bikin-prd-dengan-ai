import { getServerEnv } from '../env.ts';
import { toApiError } from './errors.ts';

export interface CioraMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface CioraClientOptions {
  fetchImpl?: typeof fetch;
  timeoutMs: number;
}

export interface CioraClient {
  complete(messages: CioraMessage[]): Promise<string>;
}

function errorName(error: unknown): string {
  if (error && typeof error === 'object' && 'name' in error) {
    return String((error as { name: unknown }).name);
  }
  return '';
}

function extractContent(payload: unknown): string | null {
  if (!payload || typeof payload !== 'object') return null;
  const choices = (payload as { choices?: unknown }).choices;
  if (!Array.isArray(choices) || choices.length === 0) return null;
  const message = (choices[0] as { message?: unknown } | null)?.message;
  if (!message || typeof message !== 'object') return null;
  const content = (message as { content?: unknown }).content;
  return typeof content === 'string' ? content : null;
}

export function createCioraClient({
  fetchImpl = fetch,
  timeoutMs,
}: CioraClientOptions): CioraClient {
  return {
    async complete(messages: CioraMessage[]): Promise<string> {
      const env = getServerEnv();
      const url = `${env.CIORA_BASE_URL.replace(/\/+$/, '')}/chat/completions`;

      let response: Response;
      try {
        response = await fetchImpl(url, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${env.CIORA_API_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ model: env.CIORA_MODEL, messages }),
          signal: AbortSignal.timeout(timeoutMs),
        });
      } catch (error) {
        const name = errorName(error);
        if (name === 'AbortError' || name === 'TimeoutError') {
          throw toApiError('AI_TIMEOUT');
        }
        throw toApiError('AI_PROVIDER_ERROR');
      }

      if (!response.ok) {
        // Status only; never log the provider body.
        console.error(`CIORA request failed with status ${response.status}`);
        throw toApiError('AI_PROVIDER_ERROR');
      }

      let payload: unknown;
      try {
        payload = await response.json();
      } catch {
        throw toApiError('AI_PROVIDER_ERROR');
      }

      const content = extractContent(payload);
      if (content === null) throw toApiError('AI_PROVIDER_ERROR');
      return content;
    },
  };
}
