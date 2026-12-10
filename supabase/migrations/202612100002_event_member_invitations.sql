-- Owner-controlled invitations. Email invitations are redeemed only by an
-- authenticated account with the matching, confirmed Supabase Auth email.
create table public.event_invitations (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  email text not null check (
    email = lower(btrim(email))
    and email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'
  ),
  role public.event_role not null check (role <> 'owner'),
  invited_by uuid not null references auth.users(id) on delete restrict,
  invited_at timestamptz not null default now(),
  redeemed_at timestamptz,
  redeemed_by uuid references auth.users(id) on delete set null
);
create unique index event_invitations_event_email_idx
  on public.event_invitations(event_id, email);
create index event_invitations_email_idx
  on public.event_invitations(email) where redeemed_at is null;

alter table public.event_invitations enable row level security;
revoke all on public.event_invitations from anon, authenticated;
grant select on public.event_invitations to authenticated;

create policy event_invitations_coordinator_read
  on public.event_invitations for select to authenticated
  using (public.has_event_role(event_id, array['owner','coordinator']::public.event_role[]));

create or replace function public.create_event_invitation(
  p_event_id uuid,
  p_email text,
  p_role public.event_role
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_invitation_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if not public.has_event_role(p_event_id, array['owner','coordinator']::public.event_role[]) then
    raise exception 'Only event coordinators can invite members' using errcode = '42501';
  end if;
  if v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
    raise exception 'Enter a valid email address';
  end if;
  if p_role is null or p_role = 'owner' then
    raise exception 'The owner role cannot be granted by invitation';
  end if;
  if p_role = 'coordinator'
     and not public.has_event_role(p_event_id, array['owner']::public.event_role[]) then
    raise exception 'Only the event owner can invite coordinators' using errcode = '42501';
  end if;
  if exists (
    select 1 from auth.users u
    join public.event_members m on m.user_id = u.id and m.event_id = p_event_id
    where lower(u.email) = v_email
  ) then
    raise exception 'This account is already a member of the event';
  end if;

  insert into public.event_invitations(event_id, email, role, invited_by, invited_at, redeemed_at, redeemed_by)
  values (p_event_id, v_email, p_role, auth.uid(), now(), null, null)
  on conflict (event_id, email) do update
    set role = excluded.role,
        invited_by = excluded.invited_by,
        invited_at = excluded.invited_at,
        redeemed_at = null,
        redeemed_by = null
  returning id into v_invitation_id;

  return v_invitation_id;
end;
$$;

create or replace function public.claim_event_invitations()
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_email text;
  v_claimed integer := 0;
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select lower(u.email) into v_email
  from auth.users u
  where u.id = auth.uid() and u.email_confirmed_at is not null;

  if v_email is null then
    return 0;
  end if;

  insert into public.event_members(event_id, user_id, role)
  select i.event_id, auth.uid(), i.role
  from public.event_invitations i
  where i.email = v_email and i.redeemed_at is null
  on conflict (event_id, user_id) do nothing;
  get diagnostics v_claimed = row_count;

  update public.event_invitations
  set redeemed_at = coalesce(redeemed_at, now()),
      redeemed_by = coalesce(redeemed_by, auth.uid())
  where email = v_email and redeemed_at is null;

  return v_claimed;
end;
$$;

create or replace function public.list_event_members(p_event_id uuid)
returns table (user_id uuid, email text, role public.event_role, joined_at timestamptz)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null or not public.has_event_role(p_event_id, array['owner','coordinator']::public.event_role[]) then
    raise exception 'Only event coordinators can view the member list' using errcode = '42501';
  end if;

  return query
  select m.user_id, coalesce(u.email, ''), m.role, m.joined_at
  from public.event_members m
  left join auth.users u on u.id = m.user_id
  where m.event_id = p_event_id
  order by m.joined_at asc;
end;
$$;

revoke all on function public.create_event_invitation(uuid, text, public.event_role) from public;
revoke all on function public.claim_event_invitations() from public;
revoke all on function public.list_event_members(uuid) from public;
grant execute on function public.create_event_invitation(uuid, text, public.event_role) to authenticated;
grant execute on function public.claim_event_invitations() to authenticated;
grant execute on function public.list_event_members(uuid) to authenticated;
