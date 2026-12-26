-- New Supabase projects no longer grant table privileges to API roles by
-- default. Grant them explicitly; RLS still limits every row to its owner.
-- anon gets nothing, and public.ai_usage stays reachable only through
-- record_ai_usage_if_allowed().

grant usage on schema public to authenticated;

grant select, insert, update, delete on
  public.profiles,
  public.projects,
  public.project_messages,
  public.plans,
  public.project_documents,
  public.workflow_nodes,
  public.workflow_edges
to authenticated;
