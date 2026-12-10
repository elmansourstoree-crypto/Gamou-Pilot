-- Return only events where the signed-in account is an event member.
-- SECURITY DEFINER avoids PostgREST nested-relationship/RLS ambiguity while
-- keeping the membership test bound to auth.uid().
create or replace function public.list_my_gamou_events()
returns table (
  event_id uuid,
  event_name text,
  event_date date,
  event_location text,
  guest_limit integer,
  role public.event_role
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select e.id, e.name, e.event_date, e.location, e.guest_limit, m.role
  from public.event_members m
  join public.events e on e.id = m.event_id
  where m.user_id = auth.uid()
  order by m.joined_at asc;
$$;

revoke all on function public.list_my_gamou_events() from public;
grant execute on function public.list_my_gamou_events() to authenticated;
