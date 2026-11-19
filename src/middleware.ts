import { createServerClient, type CookieMethodsServer } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server.js';
import { getPublicEnv } from './lib/env.ts';

export async function middleware(request: NextRequest): Promise<NextResponse> {
  const env = getPublicEnv();
  const url = env.NEXT_PUBLIC_SUPABASE_URL;
  const key = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  // Without public Supabase config there is no session to refresh; pass through.
  if (!url || !key) return NextResponse.next();

  let response = NextResponse.next({ request });

  const cookies: CookieMethodsServer = {
    getAll: () => request.cookies.getAll(),
    setAll: (cookiesToSet) => {
      cookiesToSet.forEach(({ name, value }) =>
        request.cookies.set(name, value)
      );
      response = NextResponse.next({ request });
      cookiesToSet.forEach(({ name, value, options }) =>
        response.cookies.set(name, value, options)
      );
    },
  };

  const supabase = createServerClient(url, key, { cookies });

  // Refresh only. Never redirect or block; a failed refresh still passes through.
  try {
    await supabase.auth.getUser();
  } catch {
    // best-effort refresh; no cookie or token values are logged
  }

  return response;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico)$).*)',
  ],
};
