import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mapDbError, toApiError } from '../src/lib/server/errors.ts';
import {
  generateRequestId,
  errorResponse,
  requireJsonContentType,
  readJsonBody,
  MAX_JSON_BYTES,
} from '../src/lib/server/http.ts';

const SENTINEL = 'SECRET_SENTINEL';
const URL_BASE = 'http://localhost/api/test';

function post(body: BodyInit | null, headers: Record<string, string> = {}) {
  return new Request(URL_BASE, { method: 'POST', body, headers });
}

function postStream(
  chunks: Uint8Array[],
  headers: Record<string, string> = {}
) {
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(chunk);
      controller.close();
    },
  });
  return new Request(URL_BASE, {
    method: 'POST',
    body: stream,
    headers,
    duplex: 'half',
  } as RequestInit);
}

describe('requireJsonContentType', () => {
  it('rejects a missing Content-Type with 415', () => {
    const error = requireJsonContentType(post('{}'));
    assert.equal(error?.code, 'UNSUPPORTED_MEDIA_TYPE');
    assert.equal(error?.status, 415);
  });

  it('rejects text/plain with 415', () => {
    const error = requireJsonContentType(
      post('{}', { 'content-type': 'text/plain' })
    );
    assert.equal(error?.code, 'UNSUPPORTED_MEDIA_TYPE');
    assert.equal(error?.status, 415);
  });

  it('accepts application/json with charset parameter', () => {
    const error = requireJsonContentType(
      post('{}', { 'content-type': 'application/json; charset=utf-8' })
    );
    assert.equal(error, null);
  });
});

describe('readJsonBody', () => {
  it('accepts valid JSON under the limit', async () => {
    const result = await readJsonBody(
      post('{"ok":true}', { 'content-type': 'application/json' })
    );
    assert.equal(result.ok, true);
    if (result.ok) assert.deepEqual(result.data, { ok: true });
  });

  it('returns 422 for malformed JSON', async () => {
    const result = await readJsonBody(post('{"a":'));
    assert.equal(result.ok, false);
    if (!result.ok) {
      assert.equal(result.error.code, 'VALIDATION_ERROR');
      assert.equal(result.error.status, 422);
    }
  });

  it('returns 413 for 256 KiB + 1 byte while streaming', async () => {
    const size = MAX_JSON_BYTES + 1;
    const chunkSize = 16 * 1024;
    const chunks: Uint8Array[] = [];
    let remaining = size;
    while (remaining > 0) {
      const n = Math.min(chunkSize, remaining);
      chunks.push(new Uint8Array(n).fill(0x20));
      remaining -= n;
    }
    const result = await readJsonBody(postStream(chunks));
    assert.equal(result.ok, false);
    if (!result.ok) {
      assert.equal(result.error.code, 'PAYLOAD_TOO_LARGE');
      assert.equal(result.error.status, 413);
    }
  });

  it('accepts a body exactly at the limit', async () => {
    const padding = MAX_JSON_BYTES - 2;
    const body = `"${'x'.repeat(padding)}"`;
    assert.equal(new TextEncoder().encode(body).byteLength, MAX_JSON_BYTES);
    const result = await readJsonBody(post(body));
    assert.equal(result.ok, true);
  });

  it('returns 413 when only Content-Length exceeds the limit', async () => {
    const result = await readJsonBody(
      post('{}', { 'content-length': String(MAX_JSON_BYTES + 1) })
    );
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.error.status, 413);
  });
});

describe('errorResponse', () => {
  it('returns the contract envelope with requestId and headers', async () => {
    const requestId = generateRequestId();
    const response = errorResponse(toApiError('NOT_FOUND'), requestId);
    assert.equal(response.status, 404);
    assert.equal(response.headers.get('x-request-id'), requestId);
    assert.equal(response.headers.get('cache-control'), 'no-store');

    const body = (await response.json()) as {
      error: { code: string; message: string; requestId: string };
    };
    assert.equal(body.error.code, 'NOT_FOUND');
    assert.equal(body.error.requestId, requestId);
    assert.ok(body.error.message.length > 0);
  });

  it('includes validation details when provided', async () => {
    const error = toApiError('VALIDATION_ERROR', {
      details: [{ path: 'body.name', message: 'Required' }],
    });
    const response = errorResponse(error, generateRequestId());
    const body = (await response.json()) as {
      error: { details?: Array<{ path: string; message: string }> };
    };
    assert.deepEqual(body.error.details, [
      { path: 'body.name', message: 'Required' },
    ]);
  });

  it('never leaks a raw DB message, SQL, or sentinel in body or headers', async () => {
    const raw = {
      code: 'XX000',
      message: `${SENTINEL} provider body`,
      details: `SQL SELECT ${SENTINEL}`,
      hint: SENTINEL,
    };
    const response = errorResponse(
      mapDbError(raw, 'read'),
      generateRequestId()
    );
    const text = await response.text();
    assert.ok(!text.includes(SENTINEL), 'body leaked sentinel');
    assert.ok(!text.includes('SELECT'), 'body leaked SQL');

    for (const [name, value] of response.headers.entries()) {
      assert.ok(!name.includes(SENTINEL), 'header name leaked sentinel');
      assert.ok(!value.includes(SENTINEL), `header ${name} leaked sentinel`);
    }
  });
});

describe('generateRequestId', () => {
  it('returns a UUID-shaped unique value', () => {
    const a = generateRequestId();
    const b = generateRequestId();
    assert.match(
      a,
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
    );
    assert.notEqual(a, b);
  });
});
