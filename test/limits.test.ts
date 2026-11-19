import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { AI_LIMITS } from '../src/lib/server/limits.ts';

describe('AI_LIMITS', () => {
  it('keeps every provider timeout below its maxDuration', () => {
    for (const route of Object.keys(AI_LIMITS.maxDuration) as Array<
      keyof typeof AI_LIMITS.maxDuration
    >) {
      const timeout = AI_LIMITS.providerTimeoutMs[route];
      const maxDuration = AI_LIMITS.maxDuration[route];
      assert.ok(timeout < maxDuration * 1000, `${route} timeout >= maxDuration`);
    }
  });

  it('matches the contract rate limits', () => {
    assert.deepEqual(AI_LIMITS.rateLimits.messages, {
      max: 20,
      windowSeconds: 600,
      window: '10 minutes',
    });
    assert.deepEqual(AI_LIMITS.rateLimits.plans_generate, {
      max: 6,
      windowSeconds: 900,
      window: '15 minutes',
    });
    assert.deepEqual(AI_LIMITS.rateLimits.documents_generate, {
      max: 4,
      windowSeconds: 900,
      window: '15 minutes',
    });
    assert.deepEqual(AI_LIMITS.rateLimits.documents_export, {
      max: 10,
      windowSeconds: 600,
      window: '10 minutes',
    });
  });

  it('is frozen', () => {
    assert.ok(Object.isFrozen(AI_LIMITS));
    assert.ok(Object.isFrozen(AI_LIMITS.rateLimits));
    assert.ok(Object.isFrozen(AI_LIMITS.rateLimits.messages));
  });
});
