import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { after, test } from 'node:test';

process.env.DATA_DIR = 'memory://';
const { app } = await import('../src/app.ts');
const server = app.listen(0);
after(() => server.close());
const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

async function call(method: string, path: string, body?: object, token?: string) {
  const response = await fetch(base + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: body && JSON.stringify(body),
  });
  const text = await response.text();
  return { status: response.status, data: text.startsWith('{') ? JSON.parse(text) : null };
}

test('akun dan catatan lewat API', async () => {
  const account = { email: 'ani@contoh.id', password: 'rahasia-ani' };
  const ani = (await call('POST', '/register', account)).data.token;
  const budi = (await call('POST', '/register', { ...account, email: 'budi@contoh.id' })).data.token;
  assert.equal((await call('POST', '/login', { ...account, password: 'salah-semua' })).status, 400);
  assert.equal((await call('GET', '/notes')).status, 401);

  const { status, data } = await call('POST', '/notes', { body: 'beli kopi' }, ani);
  assert.equal(status, 201);
  assert.deepEqual((await call('GET', '/notes', undefined, budi)).data.notes, []);
  assert.equal((await call('DELETE', `/notes/${data.note.id}`, undefined, budi)).status, 400);
  assert.equal((await call('DELETE', `/notes/${data.note.id}`, undefined, ani)).status, 204);

  await call('POST', '/logout', undefined, ani);
  assert.equal((await call('GET', '/notes', undefined, ani)).status, 401);
});
