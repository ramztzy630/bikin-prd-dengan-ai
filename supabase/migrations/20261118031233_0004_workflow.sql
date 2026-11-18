create table public.workflow_nodes (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  node_key text not null,
  node_type text not null,
  title text not null,
  description text,
  phase text,
  position jsonb not null,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (project_id, node_key),
  foreign key (project_id, user_id)
    references public.projects (id, user_id) on delete cascade
);

create index workflow_nodes_project_id_user_id_idx
  on public.workflow_nodes (project_id, user_id);

create trigger workflow_nodes_set_updated_at
before update on public.workflow_nodes
for each row
execute function public.set_updated_at();

create table public.workflow_edges (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  edge_key text not null,
  source_node_key text not null,
  target_node_key text not null,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique (project_id, edge_key),
  foreign key (project_id, user_id)
    references public.projects (id, user_id) on delete cascade,
  foreign key (project_id, source_node_key)
    references public.workflow_nodes (project_id, node_key)
    on update cascade on delete cascade,
  foreign key (project_id, target_node_key)
    references public.workflow_nodes (project_id, node_key)
    on update cascade on delete cascade
);

create index workflow_edges_project_id_user_id_idx
  on public.workflow_edges (project_id, user_id);
