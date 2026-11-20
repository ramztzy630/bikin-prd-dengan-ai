import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  parseApiErrorEnvelope,
  ApiClientError,
  SAFE_ERROR_MESSAGES,
  STATUS_TO_ERROR_CODE,
  isApiErrorCode,
} from '../src/lib/api/client.ts';
import type { ApiErrorCode } from '../src/lib/types/api.ts';

describe('parseApiErrorEnvelope', () => {
  it('parses a standard envelope matching API contract §10', () => {
    const raw = {
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Project name is required.',
        requestId: 'req-12345',
        details: [{ path: 'name', message: 'Value is too short.' }],
      },
    };

    const parsed = parseApiErrorEnvelope(422, raw, 'header-req-id');
    assert.equal(parsed.code, 'VALIDATION_ERROR');
    assert.equal(parsed.message, 'Project name is required.');
    assert.equal(parsed.requestId, 'req-12345');
    assert.deepEqual(parsed.details, [
      { path: 'name', message: 'Value is too short.' },
    ]);
  });

  it('uses headerRequestId when envelope does not contain a requestId', () => {
    const raw = {
      error: {
        code: 'NOT_FOUND',
        message: 'The requested resource was not found.',
      },
    };

    const parsed = parseApiErrorEnvelope(404, raw, 'hdr-999');
    assert.equal(parsed.code, 'NOT_FOUND');
    assert.equal(parsed.message, 'The requested resource was not found.');
    assert.equal(parsed.requestId, 'hdr-999');
    assert.equal(parsed.details, undefined);
  });

  it('falls back to status code mapping and safe server message on non-envelope body', () => {
    const raw = '<html>502 Bad Gateway</html>';
    const parsed = parseApiErrorEnvelope(502, raw, 'hdr-502');

    assert.equal(parsed.code, 'AI_PROVIDER_ERROR');
    assert.equal(parsed.message, SAFE_ERROR_MESSAGES.AI_PROVIDER_ERROR);
    assert.equal(parsed.requestId, 'hdr-502');
  });

  it('falls back to INTERNAL_ERROR for unmapped status codes', () => {
    const parsed = parseApiErrorEnvelope(599, null);
    assert.equal(parsed.code, 'INTERNAL_ERROR');
    assert.equal(parsed.message, SAFE_ERROR_MESSAGES.INTERNAL_ERROR);
    assert.equal(parsed.requestId, '');
  });

  it('filters malformed details items', () => {
    const raw = {
      error: {
        code: 'VALIDATION_ERROR',
        details: [
          { path: 'name', message: 'Required' },
          { invalid: true },
          null,
          'string detail',
        ],
      },
    };

    const parsed = parseApiErrorEnvelope(422, raw);
    assert.deepEqual(parsed.details, [{ path: 'name', message: 'Required' }]);
  });

  it('maps standard status codes correctly', () => {
    const statusCodes: Array<{ status: number; expectedCode: ApiErrorCode }> = [
      { status: 400, expectedCode: 'VALIDATION_ERROR' },
      { status: 401, expectedCode: 'UNAUTHORIZED' },
      { status: 403, expectedCode: 'FORBIDDEN' },
      { status: 404, expectedCode: 'NOT_FOUND' },
      { status: 409, expectedCode: 'CONFLICT' },
      { status: 413, expectedCode: 'PAYLOAD_TOO_LARGE' },
      { status: 415, expectedCode: 'UNSUPPORTED_MEDIA_TYPE' },
      { status: 422, expectedCode: 'VALIDATION_ERROR' },
      { status: 429, expectedCode: 'RATE_LIMITED' },
      { status: 500, expectedCode: 'INTERNAL_ERROR' },
      { status: 502, expectedCode: 'AI_PROVIDER_ERROR' },
      { status: 504, expectedCode: 'AI_TIMEOUT' },
    ];

    for (const { status, expectedCode } of statusCodes) {
      assert.equal(STATUS_TO_ERROR_CODE[status], expectedCode);
      const parsed = parseApiErrorEnvelope(status, {});
      assert.equal(parsed.code, expectedCode);
      assert.equal(parsed.message, SAFE_ERROR_MESSAGES[expectedCode]);
    }
  });

  it('validates isApiErrorCode helper', () => {
    assert.equal(isApiErrorCode('UNAUTHORIZED'), true);
    assert.equal(isApiErrorCode('INTERNAL_ERROR'), true);
    assert.equal(isApiErrorCode('RANDOM_ERROR'), false);
    assert.equal(isApiErrorCode(123), false);
    assert.equal(isApiErrorCode(null), false);
  });
});

describe('ApiClientError', () => {
  it('correctly populates properties on instantiation', () => {
    const err = new ApiClientError(
      'UNAUTHORIZED',
      SAFE_ERROR_MESSAGES.UNAUTHORIZED,
      'req-abc',
      401,
      [{ path: 'auth', message: 'token expired' }]
    );

    assert.equal(err.name, 'ApiClientError');
    assert.equal(err.code, 'UNAUTHORIZED');
    assert.equal(err.message, SAFE_ERROR_MESSAGES.UNAUTHORIZED);
    assert.equal(err.requestId, 'req-abc');
    assert.equal(err.status, 401);
    assert.deepEqual(err.details, [{ path: 'auth', message: 'token expired' }]);
  });
});
