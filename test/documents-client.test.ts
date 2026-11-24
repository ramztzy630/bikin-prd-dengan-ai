import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  formatDocumentErrorMessage,
  buildExportPath,
} from '../src/lib/api/documents.ts';
import { ApiClientError } from '../src/lib/api/client.ts';

describe('Documents Client Helpers', () => {
  describe('formatDocumentErrorMessage', () => {
    it('maps RATE_LIMITED without exposing raw server text or requestId', () => {
      const err = new ApiClientError('RATE_LIMITED', 'raw server text', 'req-1', 429);
      const message = formatDocumentErrorMessage(err);
      assert.equal(
        message,
        'Batas pembuatan dokumen tercapai. Coba lagi beberapa menit lagi.'
      );
      assert.doesNotMatch(message, /raw server text|req-1/);
    });

    it('maps AI_TIMEOUT without exposing raw server text or requestId', () => {
      const err = new ApiClientError('AI_TIMEOUT', 'upstream timeout details', 'req-2', 504);
      const message = formatDocumentErrorMessage(err);
      assert.equal(
        message,
        'Asisten sedang tidak bisa menyusun dokumen. Coba lagi sebentar.'
      );
      assert.doesNotMatch(message, /upstream timeout details|req-2/);
    });

    it('maps AI_PROVIDER_ERROR without exposing raw server text or requestId', () => {
      const err = new ApiClientError('AI_PROVIDER_ERROR', 'provider failure details', 'req-3', 502);
      const message = formatDocumentErrorMessage(err);
      assert.equal(
        message,
        'Asisten sedang tidak bisa menyusun dokumen. Coba lagi sebentar.'
      );
      assert.doesNotMatch(message, /provider failure details|req-3/);
    });

    it('maps AI_INVALID_OUTPUT without exposing raw server text or requestId', () => {
      const err = new ApiClientError('AI_INVALID_OUTPUT', 'invalid json trace', 'req-4', 502);
      const message = formatDocumentErrorMessage(err);
      assert.equal(message, 'Hasil dokumen tidak valid. Coba buat ulang.');
      assert.doesNotMatch(message, /invalid json trace|req-4/);
    });

    it('maps CONFLICT without exposing raw server text or requestId', () => {
      const err = new ApiClientError('CONFLICT', 'version mismatch details', 'req-5', 409);
      const message = formatDocumentErrorMessage(err);
      assert.equal(message, 'Dokumen sedang diubah. Muat ulang lalu coba lagi.');
      assert.doesNotMatch(message, /version mismatch details|req-5/);
    });

    it('maps NOT_FOUND without exposing raw server text or requestId', () => {
      const err = new ApiClientError('NOT_FOUND', 'missing row id-123', 'req-6', 404);
      const message = formatDocumentErrorMessage(err);
      assert.equal(message, 'Dokumen atau proyek tidak ditemukan.');
      assert.doesNotMatch(message, /missing row id-123|req-6/);
    });

    it('maps anything else to generic message without exposing raw server text or requestId', () => {
      const internal = new ApiClientError('INTERNAL_ERROR', 'stack trace', 'req-7', 500);
      const validation = new ApiClientError('VALIDATION_ERROR', 'raw secret detail', 'req-8', 422);
      const tooLarge = new ApiClientError('PAYLOAD_TOO_LARGE', 'body too big', 'req-9', 413);

      for (const err of [internal, validation, tooLarge]) {
        const message = formatDocumentErrorMessage(err);
        assert.equal(message, 'Terjadi kesalahan. Coba lagi.');
        assert.doesNotMatch(message, /stack trace|raw secret detail|body too big|req-[789]/);
      }

      assert.equal(
        formatDocumentErrorMessage(new Error('boom')),
        'Terjadi kesalahan. Coba lagi.'
      );
      assert.equal(
        formatDocumentErrorMessage('string failure'),
        'Terjadi kesalahan. Coba lagi.'
      );
    });
  });

  describe('buildExportPath', () => {
    it('returns the base path when fileNames is omitted or empty', () => {
      assert.equal(buildExportPath('proj-1'), '/api/projects/proj-1/documents/export');
      assert.equal(
        buildExportPath('proj-1', []),
        '/api/projects/proj-1/documents/export'
      );
    });

    it('encodes the project id', () => {
      assert.equal(
        buildExportPath('a b/c'),
        '/api/projects/a%20b%2Fc/documents/export'
      );
    });

    it('joins and encodes fileNames', () => {
      assert.equal(
        buildExportPath('proj-1', ['PRD.md', 'BRIEF.md']),
        '/api/projects/proj-1/documents/export?fileNames=PRD.md%2CBRIEF.md'
      );
    });
  });
});
