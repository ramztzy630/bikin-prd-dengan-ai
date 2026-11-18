create table public.project_messages (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  created_at timestamptz not null default now(),
  foreign key (project_id, user_id)
    references public.projects (id, user_id) on delete cascade
);

create index project_messages_project_id_user_id_idx
  on public.project_messages (project_id, user_id);

create table public.plans (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  version integer not null,
  content jsonb not null,
  assumptions jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  unique (project_id, version),
  foreign key (project_id, user_id)
    references public.projects (id, user_id) on delete cascade
);

create index plans_project_id_user_id_idx
  on public.plans (project_id, user_id);

create table public.project_documents (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  file_name text not null,
  content text not null,
  version integer not null default 1,
  updated_at timestamptz not null default now(),
  foreign key (project_id, user_id)
    references public.projects (id, user_id) on delete cascade
);

create index project_documents_project_id_user_id_idx
  on public.project_documents (project_id, user_id);

create trigger project_documents_set_updated_at
before update on public.project_documents
for each row
execute function public.set_updated_at();
