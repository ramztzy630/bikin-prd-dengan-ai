import type { ApiError, ApiErrorCode } from '../types/api.ts';

export const SAFE_ERROR_MESSAGES: Record<ApiErrorCode, string> = {
  UNAUTHORIZED: 'Authentication is required.',
  FORBIDDEN: 'You do not have access to this resource.',
  NOT_FOUND: 'The requested resource was not found.',
  CONFLICT: 'The request conflicts with the current state.',
  VALIDATION_ERROR: 'The request was invalid.',
  PAYLOAD_TOO_LARGE: 'The request body is too large.',
  UNSUPPORTED_MEDIA_TYPE: 'Content-Type must be application/json.',
  RATE_LIMITED: 'Too many requests. Please try again later.',
  CONFIGURATION_ERROR: 'The service is unavailable due to a configuration error.',
  AI_PROVIDER_ERROR: 'The AI provider is currently unavailable.',
  AI_TIMEOUT: 'The AI request timed out.',
  AI_INVALID_OUTPUT: 'The AI response was invalid.',
  INTERNAL_ERROR: 'An unexpected error occurred.',
};

export const STATUS_TO_ERROR_CODE: Record<number, ApiErrorCode> = {
  400: 'VALIDATION_ERROR',
  401: 'UNAUTHORIZED',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
  409: 'CONFLICT',
  413: 'PAYLOAD_TOO_LARGE',
  415: 'UNSUPPORTED_MEDIA_TYPE',
  422: 'VALIDATION_ERROR',
  429: 'RATE_LIMITED',
  502: 'AI_PROVIDER_ERROR',
  504: 'AI_TIMEOUT',
  500: 'INTERNAL_ERROR',
};

export function isApiErrorCode(val: unknown): val is ApiErrorCode {
  return typeof val === 'string' && val in SAFE_ERROR_MESSAGES;
}

export class ApiClientError extends Error {
  readonly code: ApiErrorCode;
  readonly requestId: string;
  readonly details?: Array<{ path: string; message: string }>;
  readonly status: number;

  constructor(
    code: ApiErrorCode,
    message: string,
    requestId: string = '',
    status: number = 0,
    details?: Array<{ path: string; message: string }>
  ) {
    super(message);
    this.name = 'ApiClientError';
    this.code = code;
    this.requestId = requestId;
    this.status = status;
    this.details = details;
  }
}

export interface ParsedApiError {
  code: ApiErrorCode;
  message: string;
  requestId: string;
  details?: Array<{ path: string; message: string }>;
}

export function parseApiErrorEnvelope(
  status: number,
  bodyData: unknown,
  headerRequestId: string = ''
): ParsedApiError {
  let code: ApiErrorCode = STATUS_TO_ERROR_CODE[status] || 'INTERNAL_ERROR';
  let message: string = SAFE_ERROR_MESSAGES[code];
  let requestId = headerRequestId;
  let details: Array<{ path: string; message: string }> | undefined;

  if (bodyData && typeof bodyData === 'object' && 'error' in bodyData) {
    const err = (bodyData as Partial<ApiError>).error;
    if (err && typeof err === 'object') {
      if (isApiErrorCode(err.code)) {
        code = err.code;
        if (typeof err.message === 'string' && err.message.trim().length > 0) {
          message = err.message;
        } else {
          message = SAFE_ERROR_MESSAGES[code];
        }
      }

      if (typeof err.requestId === 'string' && err.requestId.trim().length > 0) {
        requestId = err.requestId;
      }

      if (Array.isArray(err.details)) {
        const validDetails: Array<{ path: string; message: string }> = [];
        for (const item of err.details) {
          if (
            item &&
            typeof item === 'object' &&
            typeof item.path === 'string' &&
            typeof item.message === 'string'
          ) {
            validDetails.push({ path: item.path, message: item.message });
          }
        }
        if (validDetails.length > 0) {
          details = validDetails;
        }
      }
    }
  }

  return { code, message, requestId, details };
}

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);

  let body = init?.body;
  if (
    body &&
    typeof body === 'object' &&
    !(body instanceof FormData) &&
    !(body instanceof Blob) &&
    !(body instanceof URLSearchParams)
  ) {
    body = JSON.stringify(body);
  }

  if (body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  let res: Response;
  try {
    res = await fetch(path, {
      ...init,
      headers,
      credentials: 'same-origin',
      body,
    });
  } catch {
    throw new ApiClientError(
      'INTERNAL_ERROR',
      SAFE_ERROR_MESSAGES.INTERNAL_ERROR,
      '',
      0
    );
  }

  if (!res.ok) {
    const headerRequestId = res.headers.get('x-request-id') || '';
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

    throw new ApiClientError(
      parsed.code,
      parsed.message,
      parsed.requestId,
      res.status,
      parsed.details
    );
  }

  if (res.status === 204) {
    return undefined as T;
  }

  return (await res.json()) as T;
}
