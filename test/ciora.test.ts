import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createCioraClient } from '../src/lib/server/ciora.ts';

const API_KEY = 'test-key-SENTINEL';
const COMPLETION = 'COMPLETION_SENTINEL';
const BODY_SENTINEL = 'SENTINEL_BODY';

process.env.CIORA_API_KEY = API_KEY;
process.env.CIORA_BASE_URL = 'https://ciora.test/v1';
process.env.CIORA_MODEL = 'test-model';

interface FetchCall {
  url: string;
  init: RequestInit;
}

function fakeFetch(
  handler: () => Promise<Response>
): { fetchImpl: typeof fetch; calls: FetchCall[] } {
  const calls: FetchCall[] = [];
  const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit) => {
    calls.push({ url: String(input), init: init ?? {} });
    return handler();
  }) as typeof fetch;
  return { fetchImpl, calls };
}

function captureConsole(): {
  logs: string[];
  restore: () => void;
} {
  const original = console.error;
  const logs: string[] = [];
  console.error = (...args: unknown[]) => {
    logs.push(args.map(String).join(' '));
  };
  return { logs, restore: () => (console.error = original) };
}

async function caught(promise: Promise<unknown>): Promise<{
  code?: string;
  status?: number;
  message?: string;
  raw: unknown;
}> {
  try {
    await promise;
  } catch (err) {
    const e = err as { code?: string; status?: number; message?: string };
    return { code: e.code, status: e.status, message: e.message, raw: err };
  }
  assert.fail('expected function to throw');
}

describe('createCioraClient.complete', () => {
  it('returns the assistant content and sends the fixed provider request', async () => {
    const { fetchImpl, calls } = fakeFetch(async () =>
      Response.json({ choices: [{ message: { content: COMPLETION } }] })
    );
    const client = createCioraClient({ fetchImpl, timeoutMs: 1_000 });

    const content = await client.complete([
      { role: 'user', content: 'hello' },
    ]);

    assert.equal(content, COMPLETION);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, 'https://ciora.test/v1/chat/completions');
    const headers = calls[0].init.headers as Record<string, string>;
    assert.equal(headers.Authorization, `Bearer ${API_KEY}`);
    const body = JSON.parse(String(calls[0].init.body)) as {
      model: string;
      messages: unknown;
    };
    assert.equal(body.model, 'test-model');
    assert.deepEqual(body.messages, [{ role: 'user', content: 'hello' }]);
  });

  it('maps AbortError to AI_TIMEOUT', async () => {
    const abort = Object.assign(new Error('aborted'), { name: 'AbortError' });
    const { fetchImpl, calls } = fakeFetch(async () => {
      throw abort;
    });
    const client = createCioraClient({ fetchImpl, timeoutMs: 1_000 });
    const err = await caught(client.complete([]));
    assert.equal(err.code, 'AI_TIMEOUT');
    assert.equal(err.status, 504);
    assert.equal(calls.length, 1);
  });

  it('maps TimeoutError to AI_TIMEOUT', async () => {
    const timeout = Object.assign(new Error('timed out'), {
      name: 'TimeoutError',
    });
    const { fetchImpl } = fakeFetch(async () => {
      throw timeout;
    });
    const client = createCioraClient({ fetchImpl, timeoutMs: 1_000 });
    const err = await caught(client.complete([]));
    assert.equal(err.code, 'AI_TIMEOUT');
  });

  it('maps a network TypeError to AI_PROVIDER_ERROR', async () => {
    const { fetchImpl } = fakeFetch(async () => {
      throw new TypeError('network down');
    });
    const client = createCioraClient({ fetchImpl, timeoutMs: 1_000 });
    const err = await caught(client.complete([]));
    assert.equal(err.code, 'AI_PROVIDER_ERROR');
    assert.equal(err.status, 502);
  });

  it('maps non-2xx to AI_PROVIDER_ERROR without the body or retrying', async () => {
    const { logs, restore } = captureConsole();
    try {
      const { fetchImpl, calls } = fakeFetch(async () =>
        new Response(BODY_SENTINEL, { status: 500 })
      );
      const client = createCioraClient({ fetchImpl, timeoutMs: 1_000 });
      const err = await caught(client.complete([]));

      assert.equal(err.code, 'AI_PROVIDER_ERROR');
      assert.equal(calls.length, 1);
      assert.ok(!(err.message ?? '').includes(BODY_SENTINEL));
      assert.ok(!JSON.stringify(err.raw).includes(BODY_SENTINEL));
      assert.ok(logs.some((line) => line.includes('status 500')));
      assert.ok(!logs.some((line) => line.includes(BODY_SENTINEL)));
    } finally {
      restore();
    }
  });

  it('maps malformed JSON to AI_PROVIDER_ERROR', async () => {
    const { fetchImpl } = fakeFetch(
      async () => new Response('not-json', { status: 200 })
    );
    const client = createCioraClient({ fetchImpl, timeoutMs: 1_000 });
    const err = await caught(client.complete([]));
    assert.equal(err.code, 'AI_PROVIDER_ERROR');
  });

  it('maps missing choices[0].message.content to AI_PROVIDER_ERROR', async () => {
    const { fetchImpl } = fakeFetch(async () =>
      Response.json({ choices: [{ message: {} }] })
    );
    const client = createCioraClient({ fetchImpl, timeoutMs: 1_000 });
    const err = await caught(client.complete([]));
    assert.equal(err.code, 'AI_PROVIDER_ERROR');
  });

  it('never logs the completion or the API key', async () => {
    const { logs, restore } = captureConsole();
    try {
      const { fetchImpl } = fakeFetch(async () =>
        Response.json({ choices: [{ message: { content: COMPLETION } }] })
      );
      const client = createCioraClient({ fetchImpl, timeoutMs: 1_000 });
      await client.complete([{ role: 'user', content: COMPLETION }]);
    } finally {
      restore();
    }
    assert.ok(!logs.some((line) => line.includes(COMPLETION)));
    assert.ok(!logs.some((line) => line.includes(API_KEY)));
  });
});
