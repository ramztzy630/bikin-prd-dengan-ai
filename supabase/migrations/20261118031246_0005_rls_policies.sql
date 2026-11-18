alter table public.profiles enable row level security;
alter table public.projects enable row level security;
alter table public.project_messages enable row level security;
alter table public.plans enable row level security;
alter table public.project_documents enable row level security;
alter table public.workflow_nodes enable row level security;
alter table public.workflow_edges enable row level security;

create policy profiles_select_own
on public.profiles
for select
to authenticated
using (id = (select auth.uid()));

create policy profiles_insert_own
on public.profiles
for insert
to authenticated
with check (id = (select auth.uid()));

create policy profiles_update_own
on public.profiles
for update
to authenticated
using (id = (select auth.uid()))
with check (id = (select auth.uid()));

create policy profiles_delete_own
on public.profiles
for delete
to authenticated
using (id = (select auth.uid()));

create policy projects_select_own
on public.projects
for select
to authenticated
using (user_id = (select auth.uid()));

create policy projects_insert_own
on public.projects
for insert
to authenticated
with check (user_id = (select auth.uid()));

create policy projects_update_own
on public.projects
for update
to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

create policy projects_delete_own
on public.projects
for delete
to authenticated
using (user_id = (select auth.uid()));

create policy project_messages_select_own
on public.project_messages
for select
to authenticated
using (
  user_id = (select auth.uid())
  and exists (
    select 1
    from public.projects p
    where p.id = project_messages.project_id
      and p.user_id = (select auth.uid())
  )
);

create policy project_messages_insert_own
on public.project_messages
for insert
to authenticated
with check (
  user_id = (select auth.uid())
  and exists (
    select 1
    from public.projects p
    where p.id = project_messages.project_id
      and p.user_id = (select auth.uid())
  )
);

create policy project_messages_update_own
on public.project_messages
for update
to authenticated
using (
  user_id = (select auth.uid())
  and exists (
    select 1
    from public.projects p
    where p.id = project_messages.project_id
      and p.user_id = (select auth.uid())
  )
)
with check (
  user_id = (select auth.uid())
  and exists (
    select 1
    from public.projects p
    where p.id = project_messages.project_id
      and p.user_id = (select auth.uid())
  )
);

create policy project_messages_delete_own
on public.project_messages
for delete
to authenticated
using (
  user_id = (select auth.uid())
  and exists (
    select 1
    from public.projects p
    where p.id = project_messages.project_id
      and p.user_id = (select auth.uid())
  )
);

create policy plans_select_own
on public.plans
for select
to authenticated
using (
  user_id = (select auth.uid())
  and exists (
    select 1
    from public.projects p
    where p.id = plans.project_id
      and p.user_id = (select auth.uid())
  )
);

create policy plans_insert_own
on public.plans
for insert
to authenticated
with check (
  user_id = (select auth.uid())
  and exists (
    select 1
    from public.projects p
    where p.id = plans.project_id
      and p.user_id = (select auth.uid())
  )
);

create policy plans_update_own
on public.plans
for update
to authenticated
using (
  user_id = (select auth.uid())
  and exists (
    select 1
    from public.projects p
    where p.id = plans.project_id
      and p.user_id = (select auth.uid())
  )
)
with check (
  user_id = (select auth.uid())
  and exists (
    select 1
    from public.projects p
    where p.id = plans.project_id
      and p.user_id = (select auth.uid())
  )
);

create policy plans_delete_own
on public.plans
for delete
to authenticated
using (
  user_id = (select auth.uid())
  and exists (
    select 1
    from public.projects p
    where p.id = plans.project_id
      and p.user_id = (select auth.uid())
  )
);

create policy project_documents_select_own
on public.project_documents
for select
to authenticated
using (
  user_id = (select auth.uid())
  and exists (
    select 1
    from public.projects p
    where p.id = project_documents.project_id
      and p.user_id = (select auth.uid())
  )
);

create policy project_documents_insert_own
on public.project_documents
for insert
to authenticated
with check (
  user_id = (select auth.uid())
  and exists (
    select 1
    from public.projects p
    where p.id = project_documents.project_id
      and p.user_id = (select auth.uid())
  )
);

create policy project_documents_update_own
on public.project_documents
for update
to authenticated
using (
  user_id = (select auth.uid())
  and exists (
    select 1
    from public.projects p
    where p.id = project_documents.project_id
      and p.user_id = (select auth.uid())
  )
)
with check (
  user_id = (select auth.uid())
  and exists (
    select 1
    from public.projects p
    where p.id = project_documents.project_id
      and p.user_id = (select auth.uid())
  )
);

create policy project_documents_delete_own
on public.project_documents
for delete
to authenticated
using (
  user_id = (select auth.uid())
  and exists (
    select 1
    from public.projects p
    where p.id = project_documents.project_id
      and p.user_id = (select auth.uid())
  )
);

create policy workflow_nodes_select_own
on public.workflow_nodes
for select
to authenticated
using (
  user_id = (select auth.uid())
  and exists (
    select 1
    from public.projects p
    where p.id = workflow_nodes.project_id
      and p.user_id = (select auth.uid())
  )
);

create policy workflow_nodes_insert_own
on public.workflow_nodes
for insert
to authenticated
with check (
  user_id = (select auth.uid())
  and exists (
    select 1
    from public.projects p
    where p.id = workflow_nodes.project_id
      and p.user_id = (select auth.uid())
  )
);

create policy workflow_nodes_update_own
on public.workflow_nodes
for update
to authenticated
using (
  user_id = (select auth.uid())
  and exists (
    select 1
    from public.projects p
    where p.id = workflow_nodes.project_id
      and p.user_id = (select auth.uid())
  )
)
with check (
  user_id = (select auth.uid())
  and exists (
    select 1
    from public.projects p
    where p.id = workflow_nodes.project_id
      and p.user_id = (select auth.uid())
  )
);

create policy workflow_nodes_delete_own
on public.workflow_nodes
for delete
to authenticated
using (
  user_id = (select auth.uid())
  and exists (
    select 1
    from public.projects p
    where p.id = workflow_nodes.project_id
      and p.user_id = (select auth.uid())
  )
);

create policy workflow_edges_select_own
on public.workflow_edges
for select
to authenticated
using (
  user_id = (select auth.uid())
  and exists (
    select 1
    from public.projects p
    where p.id = workflow_edges.project_id
      and p.user_id = (select auth.uid())
  )
);

create policy workflow_edges_insert_own
on public.workflow_edges
for insert
to authenticated
with check (
  user_id = (select auth.uid())
  and exists (
    select 1
    from public.projects p
    where p.id = workflow_edges.project_id
      and p.user_id = (select auth.uid())
  )
);

create policy workflow_edges_update_own
on public.workflow_edges
for update
to authenticated
using (
  user_id = (select auth.uid())
  and exists (
    select 1
    from public.projects p
    where p.id = workflow_edges.project_id
      and p.user_id = (select auth.uid())
  )
)
with check (
  user_id = (select auth.uid())
  and exists (
    select 1
    from public.projects p
    where p.id = workflow_edges.project_id
      and p.user_id = (select auth.uid())
  )
);

create policy workflow_edges_delete_own
on public.workflow_edges
for delete
to authenticated
using (
  user_id = (select auth.uid())
  and exists (
    select 1
    from public.projects p
    where p.id = workflow_edges.project_id
      and p.user_id = (select auth.uid())
  )
);

revoke all on all tables in schema public from anon;
