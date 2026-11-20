import {
  apiFetch,
  ApiClientError,
  parseApiErrorEnvelope,
  SAFE_ERROR_MESSAGES,
} from './client.ts';
import type {
  ApiErrorCode,
  ListMessagesResponse,
  SendMessageResponse,
} from '../types/api.ts';
import { validateChatMessage } from '../validation/projectInput.ts';

export class MessagesApiError extends ApiClientError {
  readonly retryAfterSeconds: number | null;

  constructor(
    code: ApiErrorCode,
    message: string,
    requestId: string = '',
    status: number = 0,
    details?: Array<{ path: string; message: string }>,
    retryAfterSeconds: number | null = null
  ) {
    super(code, message, requestId, status, details);
    this.name = 'MessagesApiError';
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export function parseRetryAfterHeader(
  value: string | null | undefined
): number | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;

  const seconds = Number(trimmed);
  if (!Number.isNaN(seconds) && Number.isInteger(seconds) && seconds > 0) {
    return seconds;
  }

  const parsedDate = Date.parse(trimmed);
  if (!Number.isNaN(parsedDate)) {
    const diffSeconds = Math.ceil((parsedDate - Date.now()) / 1000);
    return diffSeconds > 0 ? diffSeconds : null;
  }

  return null;
}

export function formatChatErrorMessage(error: unknown): string {
  if (
    error instanceof ApiClientError ||
    (error && typeof error === 'object' && 'code' in error)
  ) {
    const err = error as ApiClientError & { retryAfterSeconds?: number | null };
    const code = err.code;
    const retryAfter = err.retryAfterSeconds;

    if (code === 'RATE_LIMITED' || err.status === 429) {
      if (
        typeof retryAfter === 'number' &&
        Number.isFinite(retryAfter) &&
        retryAfter > 0
      ) {
        return `Batas pesan tercapai. Coba lagi beberapa menit lagi (${retryAfter} detik).`;
      }
      return 'Batas pesan tercapai. Coba lagi beberapa menit lagi.';
    }

    if (
      code === 'AI_PROVIDER_ERROR' ||
      code === 'AI_TIMEOUT' ||
      err.status === 502 ||
      err.status === 504
    ) {
      return 'Asisten sedang tidak bisa dihubungi. Pesanmu masih ada di kotak tulis, coba kirim lagi.';
    }

    if (code === 'VALIDATION_ERROR' || err.status === 422) {
      if (err.details && err.details.length > 0 && err.details[0]?.message) {
        return err.details[0].message;
      }
      if (err.message && err.message.trim().length > 0) {
        return err.message;
      }
      return 'Pesan tidak valid.';
    }

    if (code === 'NOT_FOUND' || err.status === 404) {
      return err.message || 'The requested resource was not found.';
    }

    const requestId = err.requestId;
    if (requestId && requestId.trim().length > 0) {
      return `Terjadi kesalahan. Coba lagi. (Request ID: ${requestId.trim()})`;
    }
    return 'Terjadi kesalahan. Coba lagi.';
  }

  return 'Terjadi kesalahan. Coba lagi.';
}

export async function listProjectMessages(
  projectId: string
): Promise<ListMessagesResponse> {
  return apiFetch<ListMessagesResponse>(`/api/projects/${projectId}/messages`);
}

export async function sendProjectMessage(
  projectId: string,
  content: string
): Promise<SendMessageResponse> {
  const trimmed = (content ?? '').trim();
  const validation = validateChatMessage(trimmed);
  if (!validation.valid) {
    throw new MessagesApiError(
      'VALIDATION_ERROR',
      validation.errors[0] || 'Invalid message',
      '',
      422
    );
  }

  let res: Response;
  try {
    res = await fetch(`/api/projects/${projectId}/messages`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      credentials: 'same-origin',
      body: JSON.stringify({ content: trimmed }),
    });
  } catch {
    throw new MessagesApiError(
      'INTERNAL_ERROR',
      SAFE_ERROR_MESSAGES.INTERNAL_ERROR,
      '',
      0
    );
  }

  if (!res.ok) {
    const headerRequestId = res.headers.get('x-request-id') || '';
    const retryAfterHeader = res.headers.get('retry-after');
    const retryAfterSeconds = parseRetryAfterHeader(retryAfterHeader);

    let bodyJson: unknown = null;
    try {
      bodyJson = await res.json();
    } catch {
      // Ignore JSON parse error; raw response text is never exposed
    }

    const parsed = parseApiErrorEnvelope(res.status, bodyJson, headerRequestId);

    if (res.status === 401 && typeof window !== 'undefined') {
      window.location.href = '/login';
    }

    throw new MessagesApiError(
      parsed.code,
      parsed.message,
      parsed.requestId,
      res.status,
      parsed.details,
      retryAfterSeconds
    );
  }

  return (await res.json()) as SendMessageResponse;
}
