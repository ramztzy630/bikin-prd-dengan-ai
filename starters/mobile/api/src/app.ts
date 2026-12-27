import express, { type NextFunction, type Request, type Response } from 'express';
import { login, logout, register, userFromToken, UserError, type User } from './auth.ts';
import { addNote, deleteNote, listNotes } from './notes.ts';

export const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '20kb' }));

// Sessions travel in a header rather than a cookie, so any origin may call the API.
app.use((request, response, next) => {
  response.set({
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, content-type',
    'Access-Control-Allow-Methods': 'GET, POST, DELETE',
  });
  if (request.method === 'OPTIONS') return void response.sendStatus(204);
  next();
});

const tokenOf = (request: Request) => request.get('authorization')?.replace(/^Bearer /, '');

async function requireUser(request: Request, response: Response, next: NextFunction) {
  const user = await userFromToken(tokenOf(request));
  if (!user) return void response.status(401).json({ error: 'Silakan masuk lagi.' });
  response.locals.user = user;
  next();
}

const userId = (response: Response) => (response.locals.user as User).id;

app.post('/register', async (request, response) => {
  response.status(201).json({ token: await register(request.body?.email, request.body?.password) });
});

app.post('/login', async (request, response) => {
  response.json({ token: await login(request.body?.email, request.body?.password) });
});

app.post('/logout', async (request, response) => {
  await logout(tokenOf(request));
  response.sendStatus(204);
});

app.get('/notes', requireUser, async (_, response) => {
  response.json({ notes: await listNotes(userId(response)) });
});

app.post('/notes', requireUser, async (request, response) => {
  response.status(201).json({ note: await addNote(userId(response), request.body?.body) });
});

app.delete('/notes/:id', requireUser, async (request, response) => {
  await deleteNote(userId(response), request.params.id);
  response.sendStatus(204);
});

app.use((_, response) => void response.status(404).json({ error: 'Alamat tidak ditemukan.' }));

app.use((error: Error & { status?: number }, _: Request, response: Response, _next: NextFunction) => {
  if (error instanceof UserError) return void response.status(400).json({ error: error.message });
  if (error.status && error.status < 500) {
    return void response.status(error.status).json({ error: 'Permintaan tidak valid.' });
  }
  console.error(error);
  response.status(500).json({ error: 'Terjadi kesalahan. Coba lagi.' });
});
