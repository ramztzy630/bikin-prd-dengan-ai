import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  createSupabaseServerClientWith,
  requireUser,
  type ServerClient,
} from '../src/lib/server/supabase.ts';
import type { PublicEnv } from '../src/lib/env.ts';

const cookieStore = { getAll: () => [] };
const validEnv: PublicEnv = {
  NEXT_PUBLIC_SUPABASE_URL: 'https://example.supabase.co',
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_123',
};

function caught(fn: () => unknown): {
  code?: string;
  status?: number;
  message?: string;
  raw: unknown;
} {
  try {
    fn();
  } catch (err) {
    const e = err as { code?: string; status?: number; message?: string };
    return { code: e.code, status: e.status, message: e.message, raw: err };
  }
  assert.fail('expected function to throw');
}

interface FakeUser {
  id: string;
  email?: string;
  role?: string;
}

function fakeClient(
  result: { data: { user: FakeUser | null }; error: unknown },
  calls: string[] = []
): ServerClient {
  return {
    auth: {
      getUser: async () => {
        calls.push('getUser');
        return result;
      },
      getSession: async () => {
        calls.push('getSession');
        return { data: { session: null }, error: null };
      },
    },
  } as unknown as ServerClient;
}

describe('createSupabaseServerClientWith', () => {
  it('throws CONFIGURATION_ERROR when the URL is missing', () => {
    const err = caught(() =>
      createSupabaseServerClientWith(cookieStore, {
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_123',
      })
    );
    assert.equal(err.code, 'CONFIGURATION_ERROR');
    assert.equal(err.status, 500);
  });

  it('throws CONFIGURATION_ERROR when the publishable key is missing and does not leak the URL', () => {
    const err = caught(() =>
      createSupabaseServerClientWith(cookieStore, {
        NEXT_PUBLIC_SUPABASE_URL: 'https://example.supabase.co',
      })
    );
    assert.equal(err.code, 'CONFIGURATION_ERROR');
    assert.equal(err.status, 500);
    assert.ok(!(err.message ?? '').includes('https://example.supabase.co'));
  });
});

describe('requireUser', () => {
  it('throws UNAUTHORIZED when there is no user', async () => {
    const client = fakeClient({ data: { user: null }, error: null });
    await assert.rejects(requireUser(client), (err: { code?: string }) => {
      assert.equal(err.code, 'UNAUTHORIZED');
      return true;
    });
  });

  it('throws UNAUTHORIZED on a getUser error without leaking the text', async () => {
    const client = fakeClient({
      data: { user: null },
      error: { message: 'internal jwt detail secret' },
    });
    await assert.rejects(requireUser(client), (err: { code?: string; message?: string }) => {
      assert.equal(err.code, 'UNAUTHORIZED');
      assert.ok(!(err.message ?? '').includes('internal jwt detail secret'));
      return true;
    });
  });

  it('returns a user containing exactly id and email', async () => {
    const client = fakeClient({
      data: { user: { id: 'u1', email: 'a@example.com', role: 'admin' } },
      error: null,
    });
    const { user } = await requireUser(client);
    assert.deepEqual(Object.keys(user).sort(), ['email', 'id']);
    assert.equal(user.id, 'u1');
    assert.equal(user.email, 'a@example.com');
  });

  it('never calls getSession', async () => {
    const calls: string[] = [];
    const client = fakeClient(
      { data: { user: { id: 'u1', email: 'a@example.com' } }, error: null },
      calls
    );
    await requireUser(client);
    assert.equal(calls.filter((c) => c === 'getSession').length, 0);
  });
});

describe('source safety', () => {
  it('contains no service_role reference', () => {
    const source = readFileSync(
      new URL('../src/lib/server/supabase.ts', import.meta.url),
      'utf8'
    );
    assert.ok(!source.includes('service' + '_role'));
  });
});
