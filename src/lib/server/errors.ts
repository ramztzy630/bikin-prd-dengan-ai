export const API_ERROR_CODES = [
  'UNAUTHORIZED',
  // reserved in API_CONTRACT §10/§14, not returned in v1
  'FORBIDDEN',
  'NOT_FOUND',
  'CONFLICT',
  'VALIDATION_ERROR',
  'PAYLOAD_TOO_LARGE',
  'UNSUPPORTED_MEDIA_TYPE',
  'RATE_LIMITED',
  'CONFIGURATION_ERROR',
  'AI_PROVIDER_ERROR',
  'AI_TIMEOUT',
  'AI_INVALID_OUTPUT',
  'INTERNAL_ERROR',
] as const;

export type ApiErrorCode = (typeof API_ERROR_CODES)[number];

export type ErrorContext = 'session' | 'write' | 'read';
export type ValidationSource = 'path' | 'body';

export interface ApiErrorDetail {
  path: string;
  message: string;
}

export interface ApiError {
  code: ApiErrorCode;
  status: number;
  message: string;
  details?: ApiErrorDetail[];
  retryAfterSeconds?: number;
}

export interface ApiErrorOptions {
  details?: ApiErrorDetail[];
  retryAfterSeconds?: number;
  status?: number;
}

const DEFAULT_STATUS: Record<ApiErrorCode, number> = {
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  VALIDATION_ERROR: 422,
  PAYLOAD_TOO_LARGE: 413,
  UNSUPPORTED_MEDIA_TYPE: 415,
  RATE_LIMITED: 429,
  CONFIGURATION_ERROR: 500,
  AI_PROVIDER_ERROR: 502,
  AI_TIMEOUT: 504,
  AI_INVALID_OUTPUT: 502,
  INTERNAL_ERROR: 500,
};

const SAFE_MESSAGE: Record<ApiErrorCode, string> = {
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

export function toApiError(
  code: ApiErrorCode,
  options?: ApiErrorOptions
): ApiError {
  return {
    code,
    status: options?.status ?? DEFAULT_STATUS[code],
    message: SAFE_MESSAGE[code],
    ...(options?.details ? { details: options.details } : {}),
    ...(options?.retryAfterSeconds !== undefined
      ? { retryAfterSeconds: options.retryAfterSeconds }
      : {}),
  };
}

function sqlState(error: unknown): string | null {
  if (error && typeof error === 'object') {
    const code = (error as { code?: unknown }).code;
    if (typeof code === 'string') return code;
  }
  return null;
}

export function mapDbError(
  error: unknown,
  context: ErrorContext,
  source: ValidationSource = 'body'
): ApiError {
  const code = sqlState(error);

  switch (code) {
    case '42501':
      return context === 'session'
        ? toApiError('UNAUTHORIZED')
        : toApiError('NOT_FOUND');
    case 'P0002':
    case 'PGRST116':
      return toApiError('NOT_FOUND');
    case 'PGRST301':
      return toApiError('UNAUTHORIZED');
    case '23505':
      return toApiError('CONFLICT');
    case '23514':
    case '23503':
    case '23502':
    case '22023':
      return toApiError('VALIDATION_ERROR');
    case '22P02':
      return context === 'read' && source === 'path'
        ? toApiError('VALIDATION_ERROR', { status: 400 })
        : toApiError('VALIDATION_ERROR');
    case '22001':
      return toApiError('PAYLOAD_TOO_LARGE');
    case '42P01':
    case '42703':
    case '53300':
    case '57014':
    case 'XX000':
      return toApiError('INTERNAL_ERROR');
    default:
      return toApiError('INTERNAL_ERROR');
  }
}
