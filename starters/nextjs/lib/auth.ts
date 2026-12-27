import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { query } from './db.ts';

const derive = promisify(scrypt) as (password: string, salt: Buffer, size: number) => Promise<Buffer>;
export const SESSION_DAYS = 30;
const MAX_FAILURES = 10;

export interface User {
  id: string;
  email: string;
}

/** An error whose message is safe to show to the user. */
export class UserError extends Error {}

async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  return `${salt.toString('hex')}:${(await derive(password, salt, 64)).toString('hex')}`;
}

async function checkPassword(password: string, stored: string): Promise<boolean> {
  const [salt, hash] = stored.split(':').map((part) => Buffer.from(part, 'hex'));
  return timingSafeEqual(await derive(password, salt, 64), hash);
}

function readCredentials(email: unknown, password: unknown) {
  const address = typeof email === 'string' ? email.trim().toLowerCase() : '';
  if (address.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) {
    throw new UserError('Email tidak valid.');
  }
  if (typeof password !== 'string' || password.length < 8 || password.length > 200) {
    throw new UserError('Kata sandi minimal 8 karakter.');
  }
  return { address, password };
}

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

async function startSession(userId: string): Promise<string> {
  const token = randomBytes(32).toString('base64url');
  await query('delete from sessions where expires_at < now()');
  await query(
    `insert into sessions (token_hash, user_id, expires_at)
     values ($1, $2, now() + make_interval(days => $3))`,
    [hashToken(token), userId, SESSION_DAYS]
  );
  return token;
}

/** Creates an account and returns its session token. */
export async function register(email: unknown, password: unknown): Promise<string> {
  const input = readCredentials(email, password);
  const [user] = await query<User>(
    `insert into users (email, password_hash) values ($1, $2)
     on conflict (email) do nothing returning id, email`,
    [input.address, await hashPassword(input.password)]
  );
  if (!user) throw new UserError('Email sudah terdaftar. Silakan masuk.');
  return startSession(user.id);
}

/** Checks the password and returns a new session token. */
export async function login(email: unknown, password: unknown): Promise<string> {
  const input = readCredentials(email, password);
  await query(`delete from login_failures where created_at < now() - interval '15 minutes'`);
  const [{ count }] = await query<{ count: number }>(
    'select count(*)::int as count from login_failures where email = $1',
    [input.address]
  );
  if (count >= MAX_FAILURES) {
    throw new UserError('Terlalu banyak percobaan. Coba lagi 15 menit lagi.');
  }
  const [user] = await query<User & { password_hash: string }>(
    'select id, email, password_hash from users where email = $1',
    [input.address]
  );
  // Unknown emails are hashed too, so timing does not reveal who has an account.
  const valid = await checkPassword(
    input.password,
    user?.password_hash ?? `${'00'.repeat(16)}:${'00'.repeat(64)}`
  );
  if (!user || !valid) {
    await query('insert into login_failures (email) values ($1)', [input.address]);
    throw new UserError('Email atau kata sandi salah.');
  }
  return startSession(user.id);
}

export async function userFromToken(token: string | undefined): Promise<User | null> {
  if (!token) return null;
  const [user] = await query<User>(
    `select u.id, u.email from sessions s join users u on u.id = s.user_id
     where s.token_hash = $1 and s.expires_at > now()`,
    [hashToken(token)]
  );
  return user ?? null;
}

export async function logout(token: string | undefined): Promise<void> {
  if (token) await query('delete from sessions where token_hash = $1', [hashToken(token)]);
}
