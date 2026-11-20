import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  parseRetryAfterHeader,
  formatChatErrorMessage,
  MessagesApiError,
} from '../src/lib/api/messages.ts';
import { ApiClientError } from '../src/lib/api/client.ts';

describe('Messages Client Helpers', () => {
  describe('parseRetryAfterHeader', () => {
    it('returns null for null, undefined, or empty string', () => {
      assert.equal(parseRetryAfterHeader(null), null);
      assert.equal(parseRetryAfterHeader(undefined), null);
      assert.equal(parseRetryAfterHeader(''), null);
      assert.equal(parseRetryAfterHeader('   '), null);
    });

    it('parses valid integer seconds string', () => {
      assert.equal(parseRetryAfterHeader('30'), 30);
      assert.equal(parseRetryAfterHeader('120'), 120);
      assert.equal(parseRetryAfterHeader('  60  '), 60);
    });

    it('returns null for 0 or negative values', () => {
      assert.equal(parseRetryAfterHeader('0'), null);
      assert.equal(parseRetryAfterHeader('-10'), null);
    });

    it('returns null for invalid string that cannot be parsed', () => {
      assert.equal(parseRetryAfterHeader('not-a-number'), null);
    });
  });

  describe('MessagesApiError', () => {
    it('instantiates with expected properties and inherits from ApiClientError', () => {
      const err = new MessagesApiError(
        'RATE_LIMITED',
        'Too many requests',
        'req-123',
        429,
        undefined,
        60
      );

      assert.ok(err instanceof ApiClientError);
      assert.ok(err instanceof Error);
      assert.equal(err.code, 'RATE_LIMITED');
      assert.equal(err.message, 'Too many requests');
      assert.equal(err.requestId, 'req-123');
      assert.equal(err.status, 429);
      assert.equal(err.retryAfterSeconds, 60);
      assert.equal(err.name, 'MessagesApiError');
    });

    it('defaults optional parameters', () => {
      const err = new MessagesApiError('INTERNAL_ERROR', 'Internal error');
      assert.equal(err.code, 'INTERNAL_ERROR');
      assert.equal(err.requestId, '');
      assert.equal(err.status, 0);
      assert.equal(err.details, undefined);
      assert.equal(err.retryAfterSeconds, null);
    });
  });

  describe('formatChatErrorMessage', () => {
    it('formats 429 RATE_LIMITED without retryAfterSeconds', () => {
      const err = new MessagesApiError('RATE_LIMITED', 'Rate limited', 'req-1', 429);
      const msg = formatChatErrorMessage(err);
      assert.equal(msg, 'Batas pesan tercapai. Coba lagi beberapa menit lagi.');
    });

    it('formats 429 RATE_LIMITED with retryAfterSeconds', () => {
      const err = new MessagesApiError('RATE_LIMITED', 'Rate limited', 'req-1', 429, undefined, 45);
      const msg = formatChatErrorMessage(err);
      assert.ok(msg.includes('Batas pesan tercapai. Coba lagi beberapa menit lagi'));
      assert.ok(msg.includes('45 detik'));
    });

    it('formats 502 AI_PROVIDER_ERROR', () => {
      const err = new MessagesApiError('AI_PROVIDER_ERROR', 'Provider error', 'req-2', 502);
      const msg = formatChatErrorMessage(err);
      assert.equal(
        msg,
        'Asisten sedang tidak bisa dihubungi. Pesanmu masih ada di kotak tulis, coba kirim lagi.'
      );
    });

    it('formats 504 AI_TIMEOUT', () => {
      const err = new MessagesApiError('AI_TIMEOUT', 'Timeout', 'req-3', 504);
      const msg = formatChatErrorMessage(err);
      assert.equal(
        msg,
        'Asisten sedang tidak bisa dihubungi. Pesanmu masih ada di kotak tulis, coba kirim lagi.'
      );
    });

    it('formats 422 VALIDATION_ERROR using details if present', () => {
      const err = new MessagesApiError(
        'VALIDATION_ERROR',
        'Request invalid',
        'req-4',
        422,
        [{ path: 'content', message: 'Pesan terlalu panjang' }]
      );
      const msg = formatChatErrorMessage(err);
      assert.equal(msg, 'Pesan terlalu panjang');
    });

    it('formats 422 VALIDATION_ERROR using safe message when details absent', () => {
      const err = new MessagesApiError('VALIDATION_ERROR', 'Pesan tidak boleh kosong', 'req-5', 422);
      const msg = formatChatErrorMessage(err);
      assert.equal(msg, 'Pesan tidak boleh kosong');
    });

    it('formats generic error with requestId', () => {
      const err = new MessagesApiError('INTERNAL_ERROR', 'Server error', 'req-999', 500);
      const msg = formatChatErrorMessage(err);
      assert.equal(msg, 'Terjadi kesalahan. Coba lagi. (Request ID: req-999)');
    });

    it('formats generic error without requestId', () => {
      const err = new MessagesApiError('INTERNAL_ERROR', 'Server error', '', 500);
      const msg = formatChatErrorMessage(err);
      assert.equal(msg, 'Terjadi kesalahan. Coba lagi.');
    });

    it('handles non-ApiClientError unknown objects safely', () => {
      const msg = formatChatErrorMessage(new Error('raw crash'));
      assert.equal(msg, 'Terjadi kesalahan. Coba lagi.');
    });
  });
});
