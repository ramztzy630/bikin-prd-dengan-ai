import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.DATA_DIR = 'memory://';
const { login, logout, register, userFromToken } = await import('../src/lib/auth.ts');
const { addNote, deleteNote, listNotes } = await import('../src/lib/notes.ts');

test('daftar, masuk, dan keluar', async () => {
  const token = await register('Ani@contoh.id', 'rahasia-ani');
  assert.equal((await userFromToken(token))?.email, 'ani@contoh.id');
  await assert.rejects(register('ani@contoh.id', 'rahasia-lain'), /sudah terdaftar/);
  await assert.rejects(login('ani@contoh.id', 'salah-semua'), /salah/);
  const second = await login('ani@contoh.id', 'rahasia-ani');
  await logout(second);
  assert.equal(await userFromToken(second), null);
  assert.ok(await userFromToken(token));
});

test('catatan hanya bisa dilihat dan dihapus pemiliknya', async () => {
  const ani = (await userFromToken(await login('ani@contoh.id', 'rahasia-ani')))!;
  const budi = (await userFromToken(await register('budi@contoh.id', 'rahasia-budi')))!;
  const note = await addNote(ani.id, ' beli kopi ');
  assert.equal(note.body, 'beli kopi');
  assert.deepEqual(await listNotes(budi.id), []);
  await assert.rejects(deleteNote(budi.id, note.id), /tidak ditemukan/);
  await deleteNote(ani.id, note.id);
  assert.deepEqual(await listNotes(ani.id), []);
});

test('percobaan masuk dibatasi', async () => {
  for (let i = 0; i < 10; i += 1) {
    await assert.rejects(login('cici@contoh.id', 'tebak-tebak'), /salah/);
  }
  await assert.rejects(login('cici@contoh.id', 'tebak-tebak'), /Terlalu banyak/);
});
