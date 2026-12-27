'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { login, logout, register, UserError } from '@/lib/auth';
import { startCheckout } from '@/lib/billing';
import { addNote, deleteNote } from '@/lib/notes';
import { clearSession, requireUser, saveSession, sessionToken } from '@/lib/session';

export interface FormState {
  error?: string;
}

function toState(error: unknown): FormState {
  if (error instanceof UserError) return { error: error.message };
  console.error(error);
  return { error: 'Terjadi kesalahan. Coba lagi.' };
}

export async function enterAction(_: FormState, form: FormData): Promise<FormState> {
  const enter = form.get('mode') === 'daftar' ? register : login;
  try {
    await saveSession(await enter(form.get('email'), form.get('password')));
  } catch (error) {
    return toState(error);
  }
  redirect('/');
}

export async function logoutAction(): Promise<void> {
  await logout(await sessionToken());
  await clearSession();
  redirect('/masuk');
}

export async function addNoteAction(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  try {
    await addNote(user.id, form.get('body'));
  } catch (error) {
    return toState(error);
  }
  revalidatePath('/');
  return {};
}

export async function deleteNoteAction(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  try {
    await deleteNote(user.id, form.get('id'));
  } catch (error) {
    return toState(error);
  }
  revalidatePath('/');
  return {};
}

export async function checkoutAction(): Promise<FormState> {
  const user = await requireUser();
  let url: string;
  try {
    url = await startCheckout(user);
  } catch (error) {
    return toState(error);
  }
  redirect(url);
}
