import { z } from 'zod';

/**
 * Server-only environment variables schema.
 * CIORA credentials and server configurations must NEVER be exposed to the browser.
 */
export const serverEnvSchema = z.object({
  // Fixed CIORA provider credentials
  CIORA_API_KEY: z
    .string({ error: 'CIORA_API_KEY is required on the server' })
    .min(1, 'CIORA_API_KEY is required on the server')
    .refine(
      (val) => !val.includes('replace_with') && !val.includes('YOUR_KEY'),
      'CIORA_API_KEY must not be a placeholder'
    ),
  CIORA_BASE_URL: z
    .string()
    .url({ error: 'CIORA_BASE_URL must be a valid URL' })
    .default('https://ciora.id/v1'),
  CIORA_MODEL: z
    .string()
    .min(1)
    .default('go/gemini-3.8-flash'),

  // Optional Supabase server-only variables for later phases
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1).optional(),

  // Node environment
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
});

/**
 * Client-accessible public environment variables schema.
 * Only variables explicitly prefixed with NEXT_PUBLIC_ may appear here.
 */
export const publicEnvSchema = z
  .object({
    NEXT_PUBLIC_SUPABASE_URL: z.string().url().optional().or(z.literal('')),
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().optional().or(z.literal('')),
  })
  .superRefine((env, ctx) => {
    if (!env.NEXT_PUBLIC_SUPABASE_URL) {
      return;
    }

    if (!env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) {
      ctx.addIssue({
        code: 'custom',
        path: ['NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY'],
        message:
          'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY is required when NEXT_PUBLIC_SUPABASE_URL is set',
      });
    }
  });

export type ServerEnv = z.infer<typeof serverEnvSchema>;
export type PublicEnv = z.infer<typeof publicEnvSchema>;

/**
 * Validates server environment variables.
 * Throws a sanitized Error if validation fails (without exposing secret values).
 */
export function validateServerEnv(
  rawEnv: Record<string, string | undefined> = process.env
): ServerEnv {
  // Prevent calling on client
  if (typeof window !== 'undefined') {
    throw new Error('validateServerEnv cannot be called in client-side code.');
  }

  const result = serverEnvSchema.safeParse({
    CIORA_API_KEY: rawEnv.CIORA_API_KEY,
    CIORA_BASE_URL: rawEnv.CIORA_BASE_URL ?? 'https://ciora.id/v1',
    CIORA_MODEL: rawEnv.CIORA_MODEL ?? 'go/gemini-3.8-flash',
    SUPABASE_SERVICE_ROLE_KEY: rawEnv.SUPABASE_SERVICE_ROLE_KEY,
    NODE_ENV: rawEnv.NODE_ENV,
  });

  if (!result.success) {
    const formattedErrors = result.error.issues
      .map((err) => `${err.path.join('.')}: ${err.message}`)
      .join('; ');
    throw new Error(`Environment validation failed: ${formattedErrors}`);
  }

  return result.data;
}

/**
 * Safe server-only environment accessor.
 * Validates on call and returns typed configuration.
 */
let cachedServerEnv: ServerEnv | null = null;

export function getServerEnv(): ServerEnv {
  if (!cachedServerEnv) {
    cachedServerEnv = validateServerEnv();
  }
  return cachedServerEnv;
}

/**
 * Validates public environment variables from a raw env object.
 * Never throws: logs only invalid field paths (never values) and returns {}.
 */
export function resolvePublicEnv(
  rawEnv: Record<string, string | undefined>
): PublicEnv {
  const result = publicEnvSchema.safeParse({
    NEXT_PUBLIC_SUPABASE_URL: rawEnv.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:
      rawEnv.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  });

  if (!result.success) {
    const paths = result.error.issues
      .map((err) => err.path.join('.'))
      .join(', ');
    console.error(`Public environment validation failed: ${paths}`);
    return {} as PublicEnv;
  }

  return result.data;
}

/**
 * Validates public environment variables (safe for browser and server).
 */
export function getPublicEnv(): PublicEnv {
  return resolvePublicEnv(process.env);
}
