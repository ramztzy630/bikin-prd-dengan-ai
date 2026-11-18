-- API support objects for the v1 contract in docs/API_CONTRACT.md.
-- This migration is drafted only; do not apply without review.

-- 1. Workflow viewport persistence on the project row.
alter table public.projects
  add column workflow_viewport jsonb null;

-- 2. One document per (project, file_name).
alter table public.project_documents
  add constraint project_documents_project_id_file_name_key
  unique (project_id, file_name);

-- 3. Allowlist and self-edge CHECK constraints.
alter table public.projects
  add constraint projects_status_check
  check (status in ('draft', 'active', 'archived', 'completed'));

alter table public.workflow_nodes
  add constraint workflow_nodes_node_type_check
  check (node_type in ('idea', 'decision', 'task', 'document', 'milestone'));

alter table public.workflow_edges
  add constraint workflow_edges_no_self_loop_check
  check (source_node_key <> target_node_key);

-- 4. Shape CHECK constraints.
alter table public.workflow_nodes
  add constraint workflow_nodes_position_check
  check (
    pg_catalog.jsonb_typeof(position) = 'object'
    and pg_catalog.jsonb_typeof(position -> 'x') = 'number'
    and pg_catalog.jsonb_typeof(position -> 'y') = 'number'
  );

alter table public.workflow_nodes
  add constraint workflow_nodes_data_check
  check (pg_catalog.jsonb_typeof(data) = 'object');

alter table public.workflow_edges
  add constraint workflow_edges_data_check
  check (pg_catalog.jsonb_typeof(data) = 'object');

alter table public.projects
  add constraint projects_workflow_viewport_check
  check (
    workflow_viewport is null
    or (
      pg_catalog.jsonb_typeof(workflow_viewport) = 'object'
      and pg_catalog.jsonb_typeof(workflow_viewport -> 'x') = 'number'
      and pg_catalog.jsonb_typeof(workflow_viewport -> 'y') = 'number'
      and pg_catalog.jsonb_typeof(workflow_viewport -> 'zoom') = 'number'
    )
  );

-- 5. Full-replace workflow save in one transaction.
--    Security invoker: RLS on workflow_nodes/workflow_edges applies.
--    The caller is expected to read the graph afterwards.
create or replace function public.save_workflow(
  p_project_id uuid,
  p_nodes jsonb,
  p_edges jsonb
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
begin
  if v_user_id is null then
    raise exception 'UNAUTHORIZED' using errcode = '42501';
  end if;

  if not exists (
    select 1
    from public.projects p
    where p.id = p_project_id
      and p.user_id = v_user_id
  ) then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;

  if p_nodes is null or pg_catalog.jsonb_typeof(p_nodes) <> 'array' then
    raise exception 'p_nodes must be a JSON array' using errcode = '22023';
  end if;

  if p_edges is null or pg_catalog.jsonb_typeof(p_edges) <> 'array' then
    raise exception 'p_edges must be a JSON array' using errcode = '22023';
  end if;

  -- Serialize concurrent saves of the same project.
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_project_id::text, 0)
  );

  -- Delete edges that are no longer part of the snapshot.
  delete from public.workflow_edges we
  where we.project_id = p_project_id
    and we.user_id = v_user_id
    and not exists (
      select 1
      from pg_catalog.jsonb_array_elements(p_edges) as e
      where e ->> 'edge_key' = we.edge_key
    );

  -- Delete nodes that are no longer part of the snapshot.
  -- Enabled edges referencing them cascade.
  delete from public.workflow_nodes wn
  where wn.project_id = p_project_id
    and wn.user_id = v_user_id
    and not exists (
      select 1
      from pg_catalog.jsonb_array_elements(p_nodes) as n
      where n ->> 'node_key' = wn.node_key
    );

  -- Upsert nodes.
  insert into public.workflow_nodes (
    project_id,
    user_id,
    node_key,
    node_type,
    title,
    description,
    phase,
    position,
    data
  )
  select
    p_project_id,
    v_user_id,
    n.node_key,
    n.node_type,
    n.title,
    n.description,
    n.phase,
    n.position,
    coalesce(n.data, '{}'::jsonb)
  from pg_catalog.jsonb_to_recordset(p_nodes) as n(
    node_key text,
    node_type text,
    title text,
    description text,
    phase text,
    position jsonb,
    data jsonb
  )
  on conflict (project_id, node_key) do update
  set node_type = excluded.node_type,
      title = excluded.title,
      description = excluded.description,
      phase = excluded.phase,
      position = excluded.position,
      data = excluded.data;

  -- Upsert edges after nodes exist, respecting the composite foreign keys.
  insert into public.workflow_edges (
    project_id,
    user_id,
    edge_key,
    source_node_key,
    target_node_key,
    data
  )
  select
    p_project_id,
    v_user_id,
    e.edge_key,
    e.source_node_key,
    e.target_node_key,
    coalesce(e.data, '{}'::jsonb)
  from pg_catalog.jsonb_to_recordset(p_edges) as e(
    edge_key text,
    source_node_key text,
    target_node_key text,
    data jsonb
  )
  on conflict (project_id, edge_key) do update
  set source_node_key = excluded.source_node_key,
      target_node_key = excluded.target_node_key,
      data = excluded.data;
end;
$$;

-- 6. Durable per-user rate-limit bookkeeping. Clients have no direct access;
--    only record_ai_usage_if_allowed() reads/writes it.
create table public.ai_usage (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  route text not null,
  created_at timestamptz not null default now()
);

create index ai_usage_user_id_route_created_at_idx
  on public.ai_usage (user_id, route, created_at desc);

alter table public.ai_usage enable row level security;

create or replace function public.record_ai_usage_if_allowed(
  p_route text,
  p_max int,
  p_window interval
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_inserted int;
begin
  if v_user_id is null then
    raise exception 'UNAUTHORIZED' using errcode = '42501';
  end if;

  if p_route is null or p_route not in (
    'messages',
    'plans_generate',
    'documents_generate',
    'documents_export'
  ) then
    raise exception 'p_route is not allowed' using errcode = '22023';
  end if;

  if p_max is null or p_max <= 0 or p_max > 1000 then
    raise exception 'p_max must be between 1 and 1000' using errcode = '22023';
  end if;

  if p_window is null
    or p_window <= interval '0'
    or p_window > interval '1 day' then
    raise exception 'p_window must be greater than 0 and at most 1 day' using errcode = '22023';
  end if;

  -- Serialize per user and route so concurrent calls cannot both pass the check.
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(v_user_id::text || ':' || p_route, 0)
  );

  -- Retention: drop this user's rows that can no longer affect any window.
  delete from public.ai_usage
  where user_id = v_user_id
    and created_at < pg_catalog.now() - interval '1 day';

  insert into public.ai_usage (user_id, route)
  select v_user_id, p_route
  where (
    select pg_catalog.count(*)
    from public.ai_usage
    where user_id = v_user_id
      and route = p_route
      and created_at >= pg_catalog.now() - p_window
  ) < p_max;

  get diagnostics v_inserted = row_count;
  return v_inserted > 0;
end;
$$;

-- 7. Lock down the new objects.
revoke all on public.ai_usage from public, anon, authenticated;

revoke all on function public.save_workflow(uuid, jsonb, jsonb) from public, anon, service_role;
revoke all on function public.record_ai_usage_if_allowed(text, int, interval) from public, anon, service_role;

grant execute on function public.save_workflow(uuid, jsonb, jsonb) to authenticated;
grant execute on function public.record_ai_usage_if_allowed(text, int, interval) to authenticated;
