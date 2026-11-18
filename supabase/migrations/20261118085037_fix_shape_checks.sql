-- Tighten shape CHECKs so missing keys fail closed (NULL-safe comparisons).

alter table public.workflow_nodes
  drop constraint workflow_nodes_position_check;

alter table public.workflow_nodes
  add constraint workflow_nodes_position_check
  check (
    pg_catalog.jsonb_typeof(position) is not distinct from 'object'
    and pg_catalog.jsonb_typeof(position -> 'x') is not distinct from 'number'
    and pg_catalog.jsonb_typeof(position -> 'y') is not distinct from 'number'
  );

alter table public.projects
  drop constraint projects_workflow_viewport_check;

alter table public.projects
  add constraint projects_workflow_viewport_check
  check (
    workflow_viewport is null
    or (
      pg_catalog.jsonb_typeof(workflow_viewport) is not distinct from 'object'
      and pg_catalog.jsonb_typeof(workflow_viewport -> 'x') is not distinct from 'number'
      and pg_catalog.jsonb_typeof(workflow_viewport -> 'y') is not distinct from 'number'
      and pg_catalog.jsonb_typeof(workflow_viewport -> 'zoom') is not distinct from 'number'
    )
  );
