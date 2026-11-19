import { createServerClient } from '@supabase/ssr';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { CookieMethodsServer } from '@supabase/ssr';
import { toApiError, type ApiError } from './errors.ts';
import { getPublicEnv, type PublicEnv } from '../env.ts';

export interface AuthUser {
  id: string;
  email: string | null;
}

export type ServerClient = SupabaseClient;

function configError(): ApiError {
  return toApiError('CONFIGURATION_ERROR');
}

export function createSupabaseServerClientWith(
  cookieStore: CookieMethodsServer,
  env: PublicEnv = getPublicEnv()
): ServerClient {
  const url = env.NEXT_PUBLIC_SUPABASE_URL;
  const key = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !key) throw configError();

  return createServerClient(url, key, { cookies: cookieStore });
}

export async function createSupabaseServerClient(): Promise<ServerClient> {
  const { cookies } = await import('next/headers');
  const cookieStore = await cookies();

  return createSupabaseServerClientWith({
    getAll: () => cookieStore.getAll(),
    setAll: (cookiesToSet) => {
      try {
        cookiesToSet.forEach(({ name, value, options }) =>
          cookieStore.set(name, value, options)
        );
      } catch {
        // Server Components cannot set cookies; middleware handles refresh.
      }
    },
  });
}

export async function requireUser(
  client: ServerClient
): Promise<{ user: AuthUser; client: ServerClient }> {
  const { data, error } = await client.auth.getUser();
  const user = data?.user;

  if (error || !user) throw toApiError('UNAUTHORIZED');

  return { user: { id: user.id, email: user.email ?? null }, client };
}
