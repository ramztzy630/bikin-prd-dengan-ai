import type { ProjectMessage } from '../../../types/api.ts';
import type { CioraMessage } from '../../ciora.ts';

export const MAX_CONTEXT_MESSAGES = 20;
export const MAX_CONTEXT_CHARS = 12_000;

const SYSTEM_PROMPT =
  'You are a product planning assistant. Reply in plain text only. ' +
  'Do not output JSON, code fences, or HTML.';

export function buildMessagePrompt(
  history: ProjectMessage[],
  content: string
): CioraMessage[] {
  const recent = history.slice(-MAX_CONTEXT_MESSAGES);
  const selected: ProjectMessage[] = [];
  let chars = 0;

  for (let i = recent.length - 1; i >= 0; i -= 1) {
    const length = recent[i].content.length;
    if (chars + length > MAX_CONTEXT_CHARS) break;
    selected.unshift(recent[i]);
    chars += length;
  }

  return [
    { role: 'system', content: SYSTEM_PROMPT },
    ...selected.map((message) => ({
      role: message.role,
      content: message.content,
    })),
    { role: 'user', content },
  ];
}
