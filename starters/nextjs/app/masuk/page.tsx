import { redirect } from 'next/navigation';
import { userFromToken } from '@/lib/auth';
import { sessionToken } from '@/lib/session';
import { ActionForm } from '../ActionForm';
import { enterAction } from '../actions';

const field = 'mt-1 block w-full rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-base';

export default async function EnterPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string }>;
}) {
  if (await userFromToken(await sessionToken())) redirect('/');
  const signUp = (await searchParams).mode === 'daftar';
  return (
    <main>
      <h1 className="mb-6 text-2xl font-semibold">{signUp ? 'Daftar' : 'Masuk'}</h1>
      <ActionForm action={enterAction} className="space-y-4">
        <input type="hidden" name="mode" value={signUp ? 'daftar' : 'masuk'} />
        <label className="block text-sm font-medium">
          Email
          <input name="email" type="email" required autoComplete="email" className={field} />
        </label>
        <label className="block text-sm font-medium">
          Kata sandi
          <input
            name="password"
            type="password"
            required
            minLength={8}
            autoComplete={signUp ? 'new-password' : 'current-password'}
            className={field}
          />
        </label>
        <button className="w-full rounded-lg bg-stone-900 px-4 py-3 font-medium text-white disabled:opacity-60">
          {signUp ? 'Buat akun' : 'Masuk'}
        </button>
      </ActionForm>
      <a
        href={signUp ? '/masuk' : '/masuk?mode=daftar'}
        className="mt-4 inline-block py-2 text-sm underline underline-offset-4"
      >
        {signUp ? 'Sudah punya akun' : 'Buat akun baru'}
      </a>
    </main>
  );
}
