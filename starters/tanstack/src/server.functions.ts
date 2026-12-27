import { createServerFn } from '@tanstack/react-start';
import { deleteCookie, getCookie, setCookie } from '@tanstack/react-start/server';
import {
  login,
  logout,
  register,
  SESSION_DAYS,
  userFromToken,
  UserError,
  type User,
} from './lib/auth.ts';
import { addNote, deleteNote, listNotes } from './lib/notes.ts';

const COOKIE = 'sesi';

export interface Result {
  error?: string;
}

async function attempt(work: () => Promise<unknown>): Promise<Result> {
  try {
    await work();
    return {};
  } catch (error) {
    if (error instanceof UserError) return { error: error.message };
    console.error(error);
    return { error: 'Terjadi kesalahan. Coba lagi.' };
  }
}

async function requireUser(): Promise<User> {
  const user = await userFromToken(getCookie(COOKIE));
  if (!user) throw new UserError('Silakan masuk lagi.');
  return user;
}

const asObject = (input: unknown): Record<string, unknown> =>
  typeof input === 'object' && input !== null ? (input as Record<string, unknown>) : {};

/** Returns null when nobody is signed in. */
export const loadHome = createServerFn({ method: 'GET' }).handler(async () => {
  const user = await userFromToken(getCookie(COOKIE));
  return user && { email: user.email, notes: await listNotes(user.id) };
});

export const enter = createServerFn({ method: 'POST' })
  .validator((input: { mode: string; email: string; password: string }) => asObject(input))
  .handler(({ data }) =>
    attempt(async () => {
      const token = await (data.mode === 'daftar' ? register : login)(data.email, data.password);
      setCookie(COOKIE, token, {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        path: '/',
        maxAge: SESSION_DAYS * 24 * 60 * 60,
      });
    })
  );

export const leave = createServerFn({ method: 'POST' }).handler(async () => {
  await logout(getCookie(COOKIE));
  deleteCookie(COOKIE, { path: '/' });
});

export const createNote = createServerFn({ method: 'POST' })
  .validator((input: { body: string }) => asObject(input))
  .handler(({ data }) => attempt(async () => addNote((await requireUser()).id, data.body)));

export const removeNote = createServerFn({ method: 'POST' })
  .validator((input: { id: string }) => asObject(input))
  .handler(({ data }) => attempt(async () => deleteNote((await requireUser()).id, data.id)));
