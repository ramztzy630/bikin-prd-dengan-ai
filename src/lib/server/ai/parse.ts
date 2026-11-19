import type { z } from 'zod';
import { toApiError } from '../errors.ts';

export function parseAiJson<T>(content: string, schema: z.ZodType<T>): T {
  let value: unknown;
  try {
    value = JSON.parse(content);
  } catch {
    throw toApiError('AI_INVALID_OUTPUT');
  }

  const result = schema.safeParse(value);
  if (!result.success) throw toApiError('AI_INVALID_OUTPUT');
  return result.data;
}
