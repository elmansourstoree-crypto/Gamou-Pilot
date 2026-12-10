-- Security hardening for projects where the first schema migration was already run.
-- Members may read event membership rows, but the browser client cannot edit roles.
-- The event creator remains added safely through create_gamou_event().

drop policy if exists event_members_owner_manage on public.event_members;
revoke insert, update, delete on public.event_members from authenticated;
grant select on public.event_members to authenticated;

-- Restrict anonymous access only on this app's tables.
revoke all on public.events, public.event_members, public.teams, public.team_members,
  public.tasks, public.guest_counts, public.program_items, public.logistics_items,
  public.budget_entries, public.incidents from anon;
