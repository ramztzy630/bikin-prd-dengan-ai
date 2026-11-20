import {
  apiFetch,
  ApiClientError,
  parseApiErrorEnvelope,
  SAFE_ERROR_MESSAGES,
} from './client.ts';
import type {
  ApiErrorCode,
  GeneratePlanResponse,
  GetPlanVersionResponse,
  ListPlansResponse,
} from '../types/api.ts';

export class PlansApiError extends ApiClientError {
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
    this.name = 'PlansApiError';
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

export function formatPlanDate(isoString: string): string {
  try {
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return isoString;
    return d.toLocaleDateString('id-ID', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return isoString;
  }
}

export function validatePlanInstructions(instructions?: string): {
  valid: boolean;
  trimmed: string;
  error?: string;
} {
  const trimmed = (instructions ?? '').trim();
  if (trimmed.length > 4000) {
    return {
      valid: false,
      trimmed,
      error: 'Instruksi maksimal 4000 karakter.',
    };
  }
  return { valid: true, trimmed };
}

export function formatPlanErrorMessage(error: unknown): string {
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
        return `Batas generate plan tercapai. Coba lagi beberapa menit lagi (${retryAfter} detik).`;
      }
      return 'Batas generate plan tercapai. Coba lagi beberapa menit lagi.';
    }

    if (code === 'AI_INVALID_OUTPUT') {
      return 'Hasil plan tidak valid. Coba generate ulang.';
    }

    if (
      code === 'AI_PROVIDER_ERROR' ||
      code === 'AI_TIMEOUT' ||
      err.status === 502 ||
      err.status === 504
    ) {
      return 'Asisten sedang tidak bisa menyusun plan. Coba lagi sebentar.';
    }

    if (code === 'CONFLICT' || err.status === 409) {
      return 'Plan bertabrakan dengan generate lain. Coba lagi.';
    }

    if (code === 'VALIDATION_ERROR' || err.status === 422) {
      if (err.details && err.details.length > 0 && err.details[0]?.message) {
        return err.details[0].message;
      }
      if (err.message && err.message.trim().length > 0) {
        return err.message;
      }
      return 'Instruksi tidak valid.';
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

export const GENERATE_PLAN_TIMEOUT_MS = 95_000;

export async function listPlans(projectId: string): Promise<ListPlansResponse> {
  return apiFetch<ListPlansResponse>(`/api/projects/${projectId}/plans`);
}

export async function getPlanVersion(
  projectId: string,
  version: number
): Promise<GetPlanVersionResponse> {
  return apiFetch<GetPlanVersionResponse>(
    `/api/projects/${projectId}/plans/${version}`
  );
}

export async function generatePlan(
  projectId: string,
  instructions?: string,
  timeoutMs: number = GENERATE_PLAN_TIMEOUT_MS
): Promise<GeneratePlanResponse> {
  const validation = validatePlanInstructions(instructions);
  if (!validation.valid) {
    throw new PlansApiError(
      'VALIDATION_ERROR',
      validation.error || 'Instruksi tidak valid.',
      '',
      422,
      [{ path: 'instructions', message: validation.error || 'Instruksi tidak valid.' }]
    );
  }

  const body: { instructions?: string } = {};
  if (validation.trimmed.length > 0) {
    body.instructions = validation.trimmed;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => {
    controller.abort();
  }, timeoutMs);

  let res: Response;
  try {
    res = await fetch(`/api/projects/${projectId}/plans/generate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      credentials: 'same-origin',
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (err: unknown) {
    if (
      controller.signal.aborted ||
      (err && typeof err === 'object' && (err as { name?: string }).name === 'AbortError')
    ) {
      throw new PlansApiError(
        'AI_TIMEOUT',
        'Asisten sedang tidak bisa menyusun plan. Coba lagi sebentar.',
        '',
        504
      );
    }
    throw new PlansApiError(
      'INTERNAL_ERROR',
      SAFE_ERROR_MESSAGES.INTERNAL_ERROR,
      '',
      0
    );
  } finally {
    clearTimeout(timeoutId);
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

    throw new PlansApiError(
      parsed.code,
      parsed.message,
      parsed.requestId,
      res.status,
      parsed.details,
      retryAfterSeconds
    );
  }

  return (await res.json()) as GeneratePlanResponse;
}
