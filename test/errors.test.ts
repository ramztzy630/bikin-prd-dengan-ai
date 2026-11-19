import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  API_ERROR_CODES,
  mapDbError,
  toApiError,
  type ApiErrorCode,
  type ErrorContext,
  type ValidationSource,
} from '../src/lib/server/errors.ts';

const SENTINEL = 'SECRET_SENTINEL';

function assertNoSentinel(value: string) {
  assert.ok(!value.includes(SENTINEL), `leaked sentinel: ${value}`);
}

describe('mapDbError', () => {
  const cases: Array<{
    name: string;
    code: string;
    context: ErrorContext;
    source?: ValidationSource;
    expectedCode: ApiErrorCode;
    expectedStatus: number;
  }> = [
    { name: '42501 session', code: '42501', context: 'session', expectedCode: 'UNAUTHORIZED', expectedStatus: 401 },
    { name: '42501 write', code: '42501', context: 'write', expectedCode: 'NOT_FOUND', expectedStatus: 404 },
    { name: '42501 read', code: '42501', context: 'read', expectedCode: 'NOT_FOUND', expectedStatus: 404 },
    { name: 'P0002', code: 'P0002', context: 'read', expectedCode: 'NOT_FOUND', expectedStatus: 404 },
    { name: 'PGRST116', code: 'PGRST116', context: 'read', expectedCode: 'NOT_FOUND', expectedStatus: 404 },
    { name: 'PGRST301', code: 'PGRST301', context: 'read', expectedCode: 'UNAUTHORIZED', expectedStatus: 401 },
    { name: '23505', code: '23505', context: 'write', expectedCode: 'CONFLICT', expectedStatus: 409 },
    { name: '23514', code: '23514', context: 'write', expectedCode: 'VALIDATION_ERROR', expectedStatus: 422 },
    { name: '23503', code: '23503', context: 'write', expectedCode: 'VALIDATION_ERROR', expectedStatus: 422 },
    { name: '23502', code: '23502', context: 'write', expectedCode: 'VALIDATION_ERROR', expectedStatus: 422 },
    { name: '22023', code: '22023', context: 'write', expectedCode: 'VALIDATION_ERROR', expectedStatus: 422 },
    { name: '22P02 read path', code: '22P02', context: 'read', source: 'path', expectedCode: 'VALIDATION_ERROR', expectedStatus: 400 },
    { name: '22P02 read body', code: '22P02', context: 'read', source: 'body', expectedCode: 'VALIDATION_ERROR', expectedStatus: 422 },
    { name: '22P02 write', code: '22P02', context: 'write', source: 'path', expectedCode: 'VALIDATION_ERROR', expectedStatus: 422 },
    { name: '22001', code: '22001', context: 'write', expectedCode: 'PAYLOAD_TOO_LARGE', expectedStatus: 413 },
    { name: '42P01', code: '42P01', context: 'read', expectedCode: 'INTERNAL_ERROR', expectedStatus: 500 },
    { name: '42703', code: '42703', context: 'read', expectedCode: 'INTERNAL_ERROR', expectedStatus: 500 },
    { name: '53300', code: '53300', context: 'read', expectedCode: 'INTERNAL_ERROR', expectedStatus: 500 },
    { name: '57014', code: '57014', context: 'read', expectedCode: 'INTERNAL_ERROR', expectedStatus: 500 },
    { name: 'XX000', code: 'XX000', context: 'read', expectedCode: 'INTERNAL_ERROR', expectedStatus: 500 },
    { name: 'unknown SQLSTATE', code: 'ZZ999', context: 'write', expectedCode: 'INTERNAL_ERROR', expectedStatus: 500 },
  ];

  for (const c of cases) {
    it(`${c.name} maps to ${c.expectedCode} ${c.expectedStatus}`, () => {
      const error = mapDbError({ code: c.code }, c.context, c.source);
      assert.equal(error.code, c.expectedCode);
      assert.equal(error.status, c.expectedStatus);
    });
  }

  it('unknown error shape maps to 500 INTERNAL_ERROR', () => {
    const error = mapDbError({ message: 'boom' }, 'read');
    assert.equal(error.code, 'INTERNAL_ERROR');
    assert.equal(error.status, 500);
  });

  it('null and undefined map to 500 INTERNAL_ERROR', () => {
    assert.equal(mapDbError(null, 'read').status, 500);
    assert.equal(mapDbError(undefined, 'write').status, 500);
  });

  it('never forwards raw SQL, details, hints, or the sentinel message', () => {
    const raw = {
      code: 'XX000',
      message: `${SENTINEL} provider said no`,
      details: `SQL: SELECT ${SENTINEL}`,
      hint: SENTINEL,
    };
    const error = mapDbError(raw, 'read');
    const serialized = JSON.stringify(error);
    assertNoSentinel(serialized);
    assert.ok(!serialized.includes('SELECT'));
  });

  it('never returns FORBIDDEN or status 403', () => {
    const codes = [
      '42501',
      'P0002',
      'PGRST116',
      'PGRST301',
      '23505',
      '23514',
      '23503',
      '23502',
      '22023',
      '22P02',
      '22001',
      '42P01',
      '42703',
      '53300',
      '57014',
      'XX000',
      'ZZ999',
    ];
    const contexts: ErrorContext[] = ['session', 'write', 'read'];
    const sources: ValidationSource[] = ['path', 'body'];
    for (const code of codes) {
      for (const context of contexts) {
        for (const source of sources) {
          const error = mapDbError({ code }, context, source);
          const label = `${code} ${context} ${source}`;
          assert.notEqual(error.code, 'FORBIDDEN', label);
          assert.notEqual(error.status, 403, label);
        }
      }
    }
  });
});

describe('toApiError', () => {
  it('uses a non-empty constant message for every code', () => {
    for (const code of API_ERROR_CODES) {
      const error = toApiError(code);
      assert.equal(error.code, code);
      assert.equal(typeof error.message, 'string');
      assert.ok(error.message.trim().length > 0, `empty message for ${code}`);
      assertNoSentinel(error.message);
    }
  });

  it('uses stable safe messages per code', () => {
    const first = toApiError('NOT_FOUND');
    const second = toApiError('NOT_FOUND');
    assert.equal(first.message, second.message);
  });
});
