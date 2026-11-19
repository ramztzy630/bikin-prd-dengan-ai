import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { checkAiRateLimit } from '../src/lib/server/rate-limit.ts';
import { errorResponse } from '../src/lib/server/http.ts';
import { toApiError } from '../src/lib/server/errors.ts';

const SENTINEL = 'RPC_SENTINEL_TEXT';

interface RpcCall {
  fn: string;
  args: Record<string, unknown>;
}

function fakeClient(result: {
  data: unknown;
  error: unknown;
}): { client: { rpc: () => Promise<typeof result> }; calls: RpcCall[] } {
  const calls: RpcCall[] = [];
  return {
    calls,
    client: {
      rpc: async (fn: string, args: Record<string, unknown>) => {
        calls.push({ fn, args });
        return result;
      },
    } as never,
  };
}

interface ThrowingClient {
  rpc: (fn: string, args: Record<string, unknown>) => Promise<never>;
}

async function caught(promise: Promise<unknown>): Promise<{
  code?: string;
  status?: number;
  message?: string;
  retryAfterSeconds?: number;
  raw: unknown;
}> {
  try {
    await promise;
  } catch (err) {
    const e = err as {
      code?: string;
      status?: number;
      message?: string;
      retryAfterSeconds?: number;
    };
    return {
      code: e.code,
      status: e.status,
      message: e.message,
      retryAfterSeconds: e.retryAfterSeconds,
      raw: err,
    };
  }
  assert.fail('expected function to throw');
}

describe('checkAiRateLimit', () => {
  it('resolves when the RPC records the use', async () => {
    const { client, calls } = fakeClient({ data: true, error: null });
    await checkAiRateLimit(client, 'messages');
    assert.equal(calls.length, 1);
    assert.equal(calls[0].fn, 'record_ai_usage_if_allowed');
    assert.deepEqual(calls[0].args, {
      p_route: 'messages',
      p_max: 20,
      p_window: '600 seconds',
    });
  });

  it('throws RATE_LIMITED with the full window when the RPC returns false', async () => {
    const { client } = fakeClient({ data: false, error: null });
    const err = await caught(checkAiRateLimit(client, 'plans_generate'));
    assert.equal(err.code, 'RATE_LIMITED');
    assert.equal(err.status, 429);
    assert.equal(err.retryAfterSeconds, 900);
  });

  it('fails closed on an RPC error without leaking its text', async () => {
    const { client } = fakeClient({
      data: null,
      error: { message: SENTINEL },
    });
    const err = await caught(checkAiRateLimit(client, 'messages'));
    assert.equal(err.code, 'CONFIGURATION_ERROR');
    assert.equal(err.status, 500);
    assert.ok(!(err.message ?? '').includes(SENTINEL));
    assert.ok(!JSON.stringify(err.raw).includes(SENTINEL));
  });

  it('fails closed when the RPC throws', async () => {
    const client: ThrowingClient = {
      rpc: async () => {
        throw new Error(SENTINEL);
      },
    };
    const err = await caught(checkAiRateLimit(client as never, 'messages'));
    assert.equal(err.code, 'CONFIGURATION_ERROR');
    assert.ok(!(err.message ?? '').includes(SENTINEL));
  });

  it('rejects an unknown route before calling the RPC', async () => {
    const { client, calls } = fakeClient({ data: true, error: null });
    const err = await caught(
      checkAiRateLimit(client, 'unknown_route' as never)
    );
    assert.equal(err.code, 'CONFIGURATION_ERROR');
    assert.equal(calls.length, 0);
  });

  it('formats p_window as Postgres seconds for every route', async () => {
    const expected: Record<string, string> = {
      messages: '600 seconds',
      plans_generate: '900 seconds',
      documents_generate: '900 seconds',
      documents_export: '600 seconds',
    };
    for (const [route, window] of Object.entries(expected)) {
      const { client, calls } = fakeClient({ data: true, error: null });
      await checkAiRateLimit(client, route as never);
      assert.equal(calls[0].args.p_window, window);
    }
  });
});

function hasKeyDeep(value: unknown, key: string): boolean {
  if (Array.isArray(value)) return value.some((v) => hasKeyDeep(v, key));
  if (value && typeof value === 'object') {
    return Object.entries(value).some(
      ([k, v]) => k === key || hasKeyDeep(v, key)
    );
  }
  return false;
}

describe('errorResponse Retry-After', () => {
  it('adds Retry-After for RATE_LIMITED and keeps extra headers', async () => {
    const response = errorResponse(
      toApiError('RATE_LIMITED', { retryAfterSeconds: 600 }),
      'req-1',
      { 'X-Extra': '1' }
    );
    assert.equal(response.status, 429);
    assert.equal(response.headers.get('retry-after'), '600');
    assert.equal(response.headers.get('x-extra'), '1');

    const body = await response.json();
    assert.ok(!hasKeyDeep(body, 'retryAfterSeconds'));
  });

  it('does not add Retry-After when the error has none', () => {
    const response = errorResponse(toApiError('RATE_LIMITED'), 'req-2');
    assert.equal(response.headers.get('retry-after'), null);
  });

  it('does not add Retry-After for non-rate-limit errors', () => {
    const response = errorResponse(
      toApiError('INTERNAL_ERROR', { retryAfterSeconds: 10 }),
      'req-3'
    );
    assert.equal(response.headers.get('retry-after'), null);
  });
});
