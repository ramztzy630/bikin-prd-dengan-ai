import { mkdirSync } from 'node:fs';

type Row = Record<string, unknown>;
interface Database {
  query(text: string, params: unknown[]): Promise<Row[]>;
  exec(text: string): Promise<void>;
}

const SCHEMA = `
  create table if not exists users (
    id uuid primary key default gen_random_uuid(),
    email text not null unique,
    password_hash text not null,
    created_at timestamptz not null default now()
  );
  create table if not exists sessions (
    token_hash text primary key,
    user_id uuid not null references users (id) on delete cascade,
    expires_at timestamptz not null
  );
  create table if not exists login_failures (
    email text not null,
    created_at timestamptz not null default now()
  );
  create index if not exists login_failures_email on login_failures (email, created_at);
  create table if not exists notes (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references users (id) on delete cascade,
    body text not null,
    created_at timestamptz not null default now()
  );
  create index if not exists notes_user on notes (user_id, created_at);
  create table if not exists orders (
    id text primary key,
    user_id uuid not null references users (id) on delete cascade,
    amount integer not null,
    status text not null default 'pending',
    created_at timestamptz not null default now()
  );
  create table if not exists subscriptions (
    user_id uuid primary key references users (id) on delete cascade,
    active_until timestamptz not null
  );
`;

async function connect(): Promise<Database> {
  const url = process.env.DATABASE_URL;
  let database: Database;
  if (url) {
    const { default: pg } = await import('pg');
    const pool = new pg.Pool({ connectionString: url, max: 5 });
    database = {
      query: async (text, params) => (await pool.query(text, params)).rows,
      exec: async (text) => void (await pool.query(text)),
    };
  } else {
    if (process.env.VERCEL) throw new Error('DATABASE_URL belum diisi.');
    // PGlite is Postgres running inside this process, so no server is needed.
    const { PGlite } = await import('@electric-sql/pglite');
    const dir = process.env.DATA_DIR ?? '.data/db';
    if (!dir.startsWith('memory://')) mkdirSync(dir, { recursive: true });
    const lite = await PGlite.create(dir);
    database = {
      query: async (text, params) => (await lite.query<Row>(text, params)).rows,
      exec: async (text) => void (await lite.exec(text)),
    };
  }
  await database.exec(SCHEMA);
  return database;
}

// Kept on globalThis so reloads in development reuse one connection.
const store = globalThis as typeof globalThis & { database?: Promise<Database> };

export async function query<T = Row>(text: string, params: unknown[] = []): Promise<T[]> {
  store.database ??= connect().catch((error) => {
    store.database = undefined;
    throw error;
  });
  return (await (await store.database).query(text, params)) as T[];
}
