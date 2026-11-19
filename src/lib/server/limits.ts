/**
 * Server-side AI limits from docs/API_CONTRACT.md §9 and §12.
 * Never configurable from the browser.
 */

const rateLimit = (max: number, windowSeconds: number, window: string) =>
  Object.freeze({ max, windowSeconds, window });

export const AI_LIMITS = Object.freeze({
  providerTimeoutMs: Object.freeze({
    messages: 55_000,
    plans: 85_000,
    documents: 85_000,
  }),
  // Candidate values. Verify against the Vercel plan (Fluid Compute on) before merge.
  maxDuration: Object.freeze({
    messages: 60,
    plans: 90,
    documents: 90,
  }),
  rateLimits: Object.freeze({
    messages: rateLimit(20, 600, '10 minutes'),
    plans_generate: rateLimit(6, 900, '15 minutes'),
    documents_generate: rateLimit(4, 900, '15 minutes'),
    documents_export: rateLimit(10, 600, '10 minutes'),
  }),
});

export type AiRateLimitRoute = keyof typeof AI_LIMITS.rateLimits;
export type AiDurationRoute = keyof typeof AI_LIMITS.maxDuration;
