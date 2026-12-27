import { UserError } from './auth.ts';
import { FREE_NOTES, getPlan } from './billing.ts';
import { query } from './db.ts';

export interface Note {
  id: string;
  body: string;
}

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export function listNotes(userId: string): Promise<Note[]> {
  return query<Note>(
    'select id, body from notes where user_id = $1 order by created_at desc, id limit 200',
    [userId]
  );
}

export async function addNote(userId: string, body: unknown): Promise<Note> {
  const text = typeof body === 'string' ? body.trim() : '';
  if (!text) throw new UserError('Catatan masih kosong.');
  if (text.length > 1000) throw new UserError('Catatan maksimal 1000 karakter.');
  const { pro } = await getPlan(userId);
  if (!pro && (await listNotes(userId)).length >= FREE_NOTES) {
    throw new UserError(`Paket Gratis dibatasi ${FREE_NOTES} catatan. Naik ke Pro untuk menambah.`);
  }
  const [note] = await query<Note>(
    'insert into notes (user_id, body) values ($1, $2) returning id, body',
    [userId, text]
  );
  return note;
}

/** The user id is part of the condition, so nobody can delete another user's note. */
export async function deleteNote(userId: string, id: unknown): Promise<void> {
  if (typeof id !== 'string' || !UUID.test(id)) throw new UserError('Catatan tidak ditemukan.');
  const rows = await query('delete from notes where id = $1 and user_id = $2 returning id', [id, userId]);
  if (rows.length === 0) throw new UserError('Catatan tidak ditemukan.');
}
