import { createFileRoute, redirect, useRouter } from '@tanstack/react-router';
import { createNote, leave, loadHome, removeNote } from '../server.functions';
import { useSubmit } from '../useSubmit';

export const Route = createFileRoute('/')({
  loader: async () => {
    const home = await loadHome();
    if (!home) throw redirect({ to: '/masuk' });
    return home;
  },
  component: HomePage,
});

function HomePage() {
  const { email, notes } = Route.useLoaderData();
  const router = useRouter();
  const add = useSubmit(
    (form) => createNote({ data: { body: String(form.get('body')) } }),
    () => router.invalidate()
  );
  const remove = useSubmit(
    (form) => removeNote({ data: { id: String(form.get('id')) } }),
    () => router.invalidate()
  );
  const error = add.error ?? remove.error;

  return (
    <main>
      <header className="mb-6 flex items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold">Catatan</h1>
          <p className="truncate text-sm text-stone-600">{email}</p>
        </div>
        <button
          onClick={async () => {
            await leave();
            await router.navigate({ to: '/masuk' });
          }}
          className="min-h-11 rounded-lg border border-stone-300 px-4 text-sm"
        >
          Keluar
        </button>
      </header>

      <form method="post" onSubmit={add.onSubmit}>
        <fieldset disabled={add.pending} className="flex gap-2">
          <input
            name="body"
            required
            maxLength={1000}
            aria-label="Catatan baru"
            placeholder="Tulis catatan"
            className="min-w-0 flex-1 rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-base"
          />
          <button className="rounded-lg bg-stone-900 px-4 font-medium text-white disabled:opacity-60">
            Simpan
          </button>
        </fieldset>
      </form>
      {error && (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {error}
        </p>
      )}

      {notes.length === 0 && <p className="mt-8 text-stone-600">Belum ada catatan</p>}
      <ul className="mt-6 divide-y divide-stone-200">
        {notes.map((note) => (
          <li key={note.id} className="flex items-center justify-between gap-4 py-3">
            <span className="min-w-0 break-words">{note.body}</span>
            <form method="post" onSubmit={remove.onSubmit}>
              <input type="hidden" name="id" value={note.id} />
              <button
                disabled={remove.pending}
                aria-label={`Hapus ${note.body}`}
                className="min-h-11 px-2 text-sm text-stone-600 underline"
              >
                Hapus
              </button>
            </form>
          </li>
        ))}
      </ul>
    </main>
  );
}
