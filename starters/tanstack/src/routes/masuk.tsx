import { createFileRoute, Link, redirect, useNavigate } from '@tanstack/react-router';
import { enter, loadHome } from '../server.functions';
import { useSubmit } from '../useSubmit';

export const Route = createFileRoute('/masuk')({
  validateSearch: (search): { mode?: 'daftar' } => (search.mode === 'daftar' ? { mode: 'daftar' } : {}),
  beforeLoad: async () => {
    if (await loadHome()) throw redirect({ to: '/' });
  },
  component: EnterPage,
});

const field = 'mt-1 block w-full rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-base';

function EnterPage() {
  const signUp = Route.useSearch().mode === 'daftar';
  const navigate = useNavigate();
  const { error, pending, onSubmit } = useSubmit(
    (form) =>
      enter({
        data: {
          mode: signUp ? 'daftar' : 'masuk',
          email: String(form.get('email')),
          password: String(form.get('password')),
        },
      }),
    () => navigate({ to: '/' })
  );
  return (
    <main>
      <h1 className="mb-6 text-2xl font-semibold">{signUp ? 'Daftar' : 'Masuk'}</h1>
      <form method="post" onSubmit={onSubmit}>
        <fieldset disabled={pending} className="space-y-4">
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
        </fieldset>
        {error && (
          <p role="alert" className="mt-2 text-sm text-red-700">
            {error}
          </p>
        )}
      </form>
      <Link
        to="/masuk"
        search={signUp ? {} : { mode: 'daftar' }}
        className="mt-4 inline-block py-2 text-sm underline underline-offset-4"
      >
        {signUp ? 'Sudah punya akun' : 'Buat akun baru'}
      </Link>
    </main>
  );
}
