import { toApiError, type ApiError } from './errors.ts';

export const MAX_JSON_BYTES = 256 * 1024;

export function generateRequestId(): string {
  return crypto.randomUUID();
}

export function errorResponse(
  apiError: ApiError,
  requestId: string,
  headers: Record<string, string> = {}
): Response {
  const body = {
    error: {
      code: apiError.code,
      message: apiError.message,
      requestId,
      ...(apiError.details ? { details: apiError.details } : {}),
    },
  };
  const responseHeaders: Record<string, string> = {
    ...headers,
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Request-Id': requestId,
  };
  if (
    apiError.code === 'RATE_LIMITED' &&
    apiError.retryAfterSeconds !== undefined
  ) {
    responseHeaders['Retry-After'] = String(apiError.retryAfterSeconds);
  }
  return new Response(JSON.stringify(body), {
    status: apiError.status,
    headers: responseHeaders,
  });
}

function mediaType(request: Request): string {
  const header = request.headers.get('content-type') ?? '';
  return header.split(';')[0].trim().toLowerCase();
}

export function requireJsonContentType(request: Request): ApiError | null {
  return mediaType(request) === 'application/json'
    ? null
    : toApiError('UNSUPPORTED_MEDIA_TYPE');
}

export type ReadJsonResult =
  | { ok: true; data: unknown }
  | { ok: false; error: ApiError };

export async function readJsonBody(
  request: Request,
  maxBytes: number = MAX_JSON_BYTES
): Promise<ReadJsonResult> {
  const tooLarge: ReadJsonResult = {
    ok: false,
    error: toApiError('PAYLOAD_TOO_LARGE'),
  };
  const invalidJson: ReadJsonResult = {
    ok: false,
    error: toApiError('VALIDATION_ERROR'),
  };

  const declared = request.headers.get('content-length');
  if (declared !== null && Number(declared) > maxBytes) return tooLarge;

  if (!request.body) return invalidJson;

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value) continue;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel().catch(() => {});
      return tooLarge;
    }
    chunks.push(value);
  }

  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }

  let text: string;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(merged);
  } catch {
    return invalidJson;
  }

  try {
    return { ok: true, data: JSON.parse(text) };
  } catch {
    return invalidJson;
  }
}
