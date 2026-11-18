import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { validateServerEnv, publicEnvSchema } from '../src/lib/env.ts';

describe('Server Environment Validation', () => {
  it('succeeds with valid CIORA credentials and defaults', () => {
    const raw = {
      CIORA_API_KEY: 'mock-valid-key-12345',
    };

    const env = validateServerEnv(raw);
    assert.equal(env.CIORA_API_KEY, 'mock-valid-key-12345');
    assert.equal(env.CIORA_BASE_URL, 'https://ciora.id/v1');
    assert.equal(env.CIORA_MODEL, 'go/gemini-3.8-flash');
  });

  it('fails when CIORA_API_KEY is missing', () => {
    const raw = {};

    assert.throws(
      () => validateServerEnv(raw),
      /CIORA_API_KEY is required on the server/
    );
  });

  it('rejects placeholder key values', () => {
    const raw = {
      CIORA_API_KEY: 'replace_with_a_new_rotated_key',
    };

    assert.throws(
      () => validateServerEnv(raw),
      /CIORA_API_KEY must not be a placeholder/
    );
  });

  it('validates custom valid CIORA_BASE_URL and MODEL', () => {
    const raw = {
      CIORA_API_KEY: 'mock-key',
      CIORA_BASE_URL: 'https://custom.ciora.id/v1',
      CIORA_MODEL: 'go/gemini-3.8-flash',
    };

    const env = validateServerEnv(raw);
    assert.equal(env.CIORA_BASE_URL, 'https://custom.ciora.id/v1');
  });

  it('rejects invalid CIORA_BASE_URL format', () => {
    const raw = {
      CIORA_API_KEY: 'mock-key',
      CIORA_BASE_URL: 'not-a-valid-url',
    };

    assert.throws(
      () => validateServerEnv(raw),
      /CIORA_BASE_URL must be a valid URL/
    );
  });
});

describe('Public Environment Validation', () => {
  it('permits empty or omitted public Supabase variables', () => {
    const result = publicEnvSchema.safeParse({});
    assert.equal(result.success, true);
  });

  it('accepts the publishable key', () => {
    const result = publicEnvSchema.safeParse({
      NEXT_PUBLIC_SUPABASE_URL: 'https://example.supabase.co',
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_123',
    });
    assert.equal(result.success, true);
  });

  it('rejects the legacy anon key alone when the URL is set', () => {
    const result = publicEnvSchema.safeParse({
      NEXT_PUBLIC_SUPABASE_URL: 'https://example.supabase.co',
      NEXT_PUBLIC_SUPABASE_ANON_KEY: 'anon-token-123',
    });
    assert.equal(result.success, false);
  });

  it('rejects a URL without any Supabase key', () => {
    const result = publicEnvSchema.safeParse({
      NEXT_PUBLIC_SUPABASE_URL: 'https://example.supabase.co',
    });
    assert.equal(result.success, false);
    assert.match(
      result.error?.issues[0]?.message ?? '',
      /NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY is required/
    );
  });

  it('rejects an invalid Supabase URL format', () => {
    const result = publicEnvSchema.safeParse({
      NEXT_PUBLIC_SUPABASE_URL: 'not-a-valid-url',
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_123',
    });
    assert.equal(result.success, false);
  });
});
