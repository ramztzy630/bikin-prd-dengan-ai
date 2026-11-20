import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  parseRetryAfterHeader,
  formatPlanDate,
  validatePlanInstructions,
  formatPlanErrorMessage,
  PlansApiError,
} from '../src/lib/api/plans.ts';
import { ApiClientError } from '../src/lib/api/client.ts';

describe('Plans Client Helpers', () => {
  describe('parseRetryAfterHeader', () => {
    it('returns null for null, undefined, or empty string', () => {
      assert.equal(parseRetryAfterHeader(null), null);
      assert.equal(parseRetryAfterHeader(undefined), null);
      assert.equal(parseRetryAfterHeader(''), null);
      assert.equal(parseRetryAfterHeader('   '), null);
    });

    it('parses valid integer seconds string', () => {
      assert.equal(parseRetryAfterHeader('30'), 30);
      assert.equal(parseRetryAfterHeader('900'), 900);
      assert.equal(parseRetryAfterHeader('  60  '), 60);
    });

    it('returns null for 0 or negative values', () => {
      assert.equal(parseRetryAfterHeader('0'), null);
      assert.equal(parseRetryAfterHeader('-15'), null);
    });

    it('returns null for invalid string that cannot be parsed', () => {
      assert.equal(parseRetryAfterHeader('invalid-seconds'), null);
    });

    it('parses future HTTP-date string into positive seconds', () => {
      const futureDate = new Date(Date.now() + 60_000).toUTCString();
      const parsed = parseRetryAfterHeader(futureDate);
      assert.ok(typeof parsed === 'number' && parsed > 0 && parsed <= 60);
    });
  });

  describe('formatPlanDate', () => {
    it('formats valid ISO date string without throwing', () => {
      const formatted = formatPlanDate('2026-11-15T09:00:00Z');
      assert.ok(typeof formatted === 'string');
      assert.ok(formatted.length > 0);
    });

    it('returns raw string for invalid date string', () => {
      assert.equal(formatPlanDate('invalid-date'), 'invalid-date');
    });
  });

  describe('validatePlanInstructions', () => {
    it('accepts undefined and empty string', () => {
      assert.deepEqual(validatePlanInstructions(undefined), { valid: true, trimmed: '' });
      assert.deepEqual(validatePlanInstructions(''), { valid: true, trimmed: '' });
      assert.deepEqual(validatePlanInstructions('   '), { valid: true, trimmed: '' });
    });

    it('accepts valid instructions and returns trimmed string', () => {
      const result = validatePlanInstructions('  Fokus pada MVP mobile  ');
      assert.equal(result.valid, true);
      assert.equal(result.trimmed, 'Fokus pada MVP mobile');
      assert.equal(result.error, undefined);
    });

    it('accepts exactly 4000 characters', () => {
      const chars = 'a'.repeat(4000);
      const result = validatePlanInstructions(chars);
      assert.equal(result.valid, true);
      assert.equal(result.trimmed.length, 4000);
    });

    it('rejects instructions with more than 4000 characters', () => {
      const chars = 'a'.repeat(4001);
      const result = validatePlanInstructions(chars);
      assert.equal(result.valid, false);
      assert.equal(result.error, 'Instruksi maksimal 4000 karakter.');
    });
  });

  describe('PlansApiError', () => {
    it('instantiates with expected properties and inherits from ApiClientError', () => {
      const err = new PlansApiError(
        'RATE_LIMITED',
        'Too many requests',
        'req-plan-1',
        429,
        undefined,
        900
      );

      assert.ok(err instanceof ApiClientError);
      assert.ok(err instanceof Error);
      assert.equal(err.code, 'RATE_LIMITED');
      assert.equal(err.message, 'Too many requests');
      assert.equal(err.requestId, 'req-plan-1');
      assert.equal(err.status, 429);
      assert.equal(err.retryAfterSeconds, 900);
      assert.equal(err.name, 'PlansApiError');
    });

    it('defaults optional parameters', () => {
      const err = new PlansApiError('INTERNAL_ERROR', 'Internal error');
      assert.equal(err.code, 'INTERNAL_ERROR');
      assert.equal(err.requestId, '');
      assert.equal(err.status, 0);
      assert.equal(err.details, undefined);
      assert.equal(err.retryAfterSeconds, null);
    });
  });

  describe('formatPlanErrorMessage', () => {
    it('formats 429 RATE_LIMITED without retryAfterSeconds', () => {
      const err = new PlansApiError('RATE_LIMITED', 'Rate limit', 'req-1', 429);
      const msg = formatPlanErrorMessage(err);
      assert.equal(msg, 'Batas generate plan tercapai. Coba lagi beberapa menit lagi.');
    });

    it('formats 429 RATE_LIMITED with retryAfterSeconds', () => {
      const err = new PlansApiError('RATE_LIMITED', 'Rate limit', 'req-1', 429, undefined, 900);
      const msg = formatPlanErrorMessage(err);
      assert.equal(
        msg,
        'Batas generate plan tercapai. Coba lagi beberapa menit lagi (900 detik).'
      );
    });

    it('formats 502 AI_PROVIDER_ERROR', () => {
      const err = new PlansApiError('AI_PROVIDER_ERROR', 'Provider error', 'req-2', 502);
      const msg = formatPlanErrorMessage(err);
      assert.equal(msg, 'Asisten sedang tidak bisa menyusun plan. Coba lagi sebentar.');
    });

    it('formats 504 AI_TIMEOUT', () => {
      const err = new PlansApiError('AI_TIMEOUT', 'Timeout', 'req-3', 504);
      const msg = formatPlanErrorMessage(err);
      assert.equal(msg, 'Asisten sedang tidak bisa menyusun plan. Coba lagi sebentar.');
    });

    it('formats 502 AI_INVALID_OUTPUT', () => {
      const err = new PlansApiError('AI_INVALID_OUTPUT', 'Invalid JSON', 'req-4', 502);
      const msg = formatPlanErrorMessage(err);
      assert.equal(msg, 'Hasil plan tidak valid. Coba generate ulang.');
    });

    it('formats 409 CONFLICT', () => {
      const err = new PlansApiError('CONFLICT', 'Conflict', 'req-5', 409);
      const msg = formatPlanErrorMessage(err);
      assert.equal(msg, 'Plan bertabrakan dengan generate lain. Coba lagi.');
    });

    it('formats 422 VALIDATION_ERROR using details if present', () => {
      const err = new PlansApiError(
        'VALIDATION_ERROR',
        'Request invalid',
        'req-6',
        422,
        [{ path: 'instructions', message: 'Instruksi maksimal 4000 karakter.' }]
      );
      const msg = formatPlanErrorMessage(err);
      assert.equal(msg, 'Instruksi maksimal 4000 karakter.');
    });

    it('formats 422 VALIDATION_ERROR using safe message when details absent', () => {
      const err = new PlansApiError(
        'VALIDATION_ERROR',
        'Instruksi tidak valid.',
        'req-7',
        422
      );
      const msg = formatPlanErrorMessage(err);
      assert.equal(msg, 'Instruksi tidak valid.');
    });

    it('formats 404 NOT_FOUND', () => {
      const err = new PlansApiError('NOT_FOUND', 'Project not found', 'req-8', 404);
      const msg = formatPlanErrorMessage(err);
      assert.equal(msg, 'Project not found');
    });

    it('formats generic error with requestId', () => {
      const err = new PlansApiError('INTERNAL_ERROR', 'Server error', 'req-999', 500);
      const msg = formatPlanErrorMessage(err);
      assert.equal(msg, 'Terjadi kesalahan. Coba lagi. (Request ID: req-999)');
    });

    it('formats generic error without requestId', () => {
      const err = new PlansApiError('INTERNAL_ERROR', 'Server error', '', 500);
      const msg = formatPlanErrorMessage(err);
      assert.equal(msg, 'Terjadi kesalahan. Coba lagi.');
    });

    it('handles non-ApiClientError unknown objects safely', () => {
      const msg = formatPlanErrorMessage(new Error('unexpected failure'));
      assert.equal(msg, 'Terjadi kesalahan. Coba lagi.');
    });
  });
});
