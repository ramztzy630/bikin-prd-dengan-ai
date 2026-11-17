# Suggested Supabase Data Model

Use UUID primary keys and `created_at` / `updated_at` timestamps. Enable Row Level Security on all user-owned tables.

## profiles
- `id uuid primary key references auth.users(id)`
- `display_name text`
- `created_at timestamptz`

## projects
- `id uuid primary key`
- `user_id uuid not null references auth.users(id)`
- `name text not null`
- `idea text`
- `description text`
- `status text not null default 'draft'`
- `created_at timestamptz`
- `updated_at timestamptz`

RLS: authenticated users can select/insert/update/delete only rows where `user_id = auth.uid()`.

## project_messages
- `id uuid primary key`
- `project_id uuid not null references projects(id) on delete cascade`
- `user_id uuid not null references auth.users(id)`
- `role text not null` — allowlist `user`, `assistant`
- `content text not null`
- `created_at timestamptz`

RLS: require ownership of the parent project and matching authenticated user.

## plans
- `id uuid primary key`
- `project_id uuid not null references projects(id) on delete cascade`
- `user_id uuid not null references auth.users(id)`
- `version integer not null`
- `content jsonb not null`
- `assumptions jsonb not null default '[]'`
- `created_at timestamptz`

## workflow_nodes
- `id uuid primary key`
- `project_id uuid not null references projects(id) on delete cascade`
- `user_id uuid not null references auth.users(id)`
- `node_key text not null`
- `node_type text not null`
- `title text not null`
- `description text`
- `phase text`
- `position jsonb not null`
- `data jsonb not null default '{}'`
- `created_at timestamptz`
- `updated_at timestamptz`
- Unique `(project_id, node_key)`

## workflow_edges
- `id uuid primary key`
- `project_id uuid not null references projects(id) on delete cascade`
- `user_id uuid not null references auth.users(id)`
- `edge_key text not null`
- `source_node_key text not null`
- `target_node_key text not null`
- `data jsonb not null default '{}'`
- `created_at timestamptz`
- Unique `(project_id, edge_key)`

Validate source and target nodes belong to the same project before saving.

## project_documents
- `id uuid primary key`
- `project_id uuid not null references projects(id) on delete cascade`
- `user_id uuid not null references auth.users(id)`
- `file_name text not null`
- `content text not null`
- `version integer not null default 1`
- `updated_at timestamptz`

## RLS implementation notes

- Enable RLS on every table.
- Policies must verify authenticated ownership, ideally through a parent-project ownership check for child tables.
- Never rely only on a project ID supplied by the browser.
- Avoid exposing the Supabase service-role key to the client.
- Test cross-user access explicitly.
- Keep schema migrations in version control.
