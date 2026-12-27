import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { SESSION_DAYS, userFromToken, type User } from './auth.ts';

const COOKIE = 'sesi';

export async function sessionToken(): Promise<string | undefined> {
  return (await cookies()).get(COOKIE)?.value;
}

export async function saveSession(token: string): Promise<void> {
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });
}

export async function clearSession(): Promise<void> {
  (await cookies()).delete(COOKIE);
}

/** Call this in every page and action that needs an account. */
export async function requireUser(): Promise<User> {
  const user = await userFromToken(await sessionToken());
  if (!user) redirect('/masuk');
  return user;
}
