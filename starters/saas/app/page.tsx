import { FREE_NOTES, getPlan } from '@/lib/billing';
import { listNotes } from '@/lib/notes';
import { requireUser } from '@/lib/session';
import { ActionForm } from './ActionForm';
import { addNoteAction, deleteNoteAction, logoutAction } from './actions';

export default async function HomePage() {
  const user = await requireUser();
  const [notes, plan] = await Promise.all([listNotes(user.id), getPlan(user.id)]);
  return (
    <main>
      <header className="mb-6 flex items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold">Catatan</h1>
          <p className="truncate text-sm text-stone-600">{user.email}</p>
        </div>
        <form action={logoutAction}>
          <button className="min-h-11 rounded-lg border border-stone-300 px-4 text-sm">Keluar</button>
        </form>
      </header>

      <a
        href="/langganan"
        className="mb-6 flex min-h-11 items-center justify-between rounded-lg border border-stone-300 px-4 text-sm"
      >
        <span>{plan.pro ? 'Paket Pro' : `Paket Gratis, ${notes.length} dari ${FREE_NOTES} catatan`}</span>
        <span className="underline underline-offset-4">Langganan</span>
      </a>

      <ActionForm action={addNoteAction} className="flex gap-2">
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
      </ActionForm>

      {notes.length === 0 && <p className="mt-8 text-stone-600">Belum ada catatan</p>}
      <ul className="mt-6 divide-y divide-stone-200">
        {notes.map((note) => (
          <li key={note.id} className="flex items-center justify-between gap-4 py-3">
            <span className="min-w-0 break-words">{note.body}</span>
            <ActionForm action={deleteNoteAction}>
              <input type="hidden" name="id" value={note.id} />
              <button aria-label={`Hapus ${note.body}`} className="min-h-11 px-2 text-sm text-stone-600 underline">
                Hapus
              </button>
            </ActionForm>
          </li>
        ))}
      </ul>
    </main>
  );
}
