import { toApiError } from './errors.ts';
import { AI_LIMITS, type AiRateLimitRoute } from './limits.ts';

interface RpcResult {
  data: unknown;
  error: unknown;
}

interface RpcClient {
  rpc(
    fn: string,
    args: Record<string, unknown>
  ): PromiseLike<RpcResult> | RpcResult;
}

export async function checkAiRateLimit(
  client: RpcClient,
  route: AiRateLimitRoute
): Promise<void> {
  const limit = AI_LIMITS.rateLimits[route];
  if (!limit) throw toApiError('CONFIGURATION_ERROR');

  let result: RpcResult;
  try {
    result = await client.rpc('record_ai_usage_if_allowed', {
      p_route: route,
      p_max: limit.max,
      p_window: `${limit.windowSeconds} seconds`,
    });
  } catch {
    // Fail closed, and never forward the RPC error text.
    throw toApiError('CONFIGURATION_ERROR');
  }

  if (result.error) throw toApiError('CONFIGURATION_ERROR');
  if (result.data === true) return;
  if (result.data === false) {
    throw toApiError('RATE_LIMITED', {
      retryAfterSeconds: limit.windowSeconds,
    });
  }
  throw toApiError('CONFIGURATION_ERROR');
}
