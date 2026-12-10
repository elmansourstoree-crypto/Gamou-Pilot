-- Gamou Pilot: shared event data, scoped by membership and RLS.
-- Apply in a Supabase project after enabling email authentication.

create type public.event_role as enum (
  'owner', 'coordinator', 'team_lead', 'field_agent', 'viewer'
);

create table public.events (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  event_date date not null,
  location text not null default '',
  guest_limit integer not null default 999 check (guest_limit between 1 and 999),
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.event_members (
  event_id uuid not null references public.events(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.event_role not null default 'viewer',
  joined_at timestamptz not null default now(),
  primary key (event_id, user_id)
);

create table public.teams (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  description text not null default '',
  color text not null default 'green',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (event_id, name)
);

create table public.team_members (
  team_id uuid not null references public.teams(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  added_at timestamptz not null default now(),
  primary key (team_id, user_id)
);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  team_id uuid references public.teams(id) on delete set null,
  title text not null check (length(trim(title)) > 0),
  details text not null default '',
  due_at timestamptz,
  priority text not null default 'medium' check (priority in ('low','medium','high','urgent')),
  status text not null default 'todo' check (status in ('todo','in_progress','blocked','done')),
  created_by uuid not null references auth.users(id) on delete restrict,
  assigned_to uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- One aggregate counter per event; deliberately no attendee names or personal data.
create table public.guest_counts (
  event_id uuid primary key references public.events(id) on delete cascade,
  arrived_count integer not null default 0 check (arrived_count >= 0),
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);

create table public.program_items (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  team_id uuid references public.teams(id) on delete set null,
  title text not null check (length(trim(title)) > 0),
  starts_at timestamptz,
  ends_at timestamptz,
  location text not null default '',
  notes text not null default '',
  sort_order integer not null default 0,
  status text not null default 'planned' check (status in ('planned','ready','live','done','cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at is null or starts_at is null or ends_at >= starts_at)
);

create table public.logistics_items (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  team_id uuid references public.teams(id) on delete set null,
  category text not null,
  name text not null check (length(trim(name)) > 0),
  quantity numeric(12,2),
  unit text not null default '',
  status text not null default 'to_confirm' check (status in ('to_confirm','in_progress','ready','blocked')),
  notes text not null default '',
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table public.budget_entries (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  direction text not null check (direction in ('expense','contribution')),
  category text not null,
  description text not null default '',
  amount_xof bigint not null check (amount_xof >= 0),
  entry_date date,
  recorded_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Operational reports only; do not put diagnosis or other sensitive medical details here.
create table public.incidents (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  team_id uuid references public.teams(id) on delete set null,
  category text not null check (category in ('safety','health_referral','lost_person','access','logistics','other')),
  severity text not null default 'normal' check (severity in ('low','normal','high','critical')),
  status text not null default 'open' check (status in ('open','assigned','resolved','closed')),
  location text not null default '',
  summary text not null check (length(trim(summary)) > 0),
  reported_by uuid not null references auth.users(id) on delete restrict,
  assigned_to uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);

create index tasks_event_status_idx on public.tasks(event_id, status);
create index tasks_team_due_idx on public.tasks(team_id, due_at);
create index program_event_order_idx on public.program_items(event_id, sort_order, starts_at);
create index logistics_event_status_idx on public.logistics_items(event_id, status);
create index incidents_event_status_idx on public.incidents(event_id, status, created_at desc);
create index budget_event_date_idx on public.budget_entries(event_id, entry_date desc);

-- Security-definer helpers avoid recursive RLS checks on event_members/team_members.
create or replace function public.is_event_member(p_event_id uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.event_members m
    where m.event_id = p_event_id and m.user_id = auth.uid()
  );
$$;

create or replace function public.has_event_role(p_event_id uuid, p_roles public.event_role[])
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.event_members m
    where m.event_id = p_event_id and m.user_id = auth.uid() and m.role = any(p_roles)
  );
$$;

create or replace function public.is_team_member(p_team_id uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.team_members tm
    where tm.team_id = p_team_id and tm.user_id = auth.uid()
  );
$$;

create or replace function public.is_team_member_for_event(p_team_id uuid, p_event_id uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.team_members tm
    join public.teams t on t.id = tm.team_id
    where tm.team_id = p_team_id
      and tm.user_id = auth.uid()
      and t.event_id = p_event_id
  );
$$;

revoke all on function public.is_event_member(uuid) from public;
revoke all on function public.has_event_role(uuid, public.event_role[]) from public;
revoke all on function public.is_team_member(uuid) from public;
revoke all on function public.is_team_member_for_event(uuid, uuid) from public;
grant execute on function public.is_event_member(uuid) to authenticated;
grant execute on function public.has_event_role(uuid, public.event_role[]) to authenticated;
grant execute on function public.is_team_member(uuid) to authenticated;
grant execute on function public.is_team_member_for_event(uuid, uuid) to authenticated;

-- Create the initial event and make its creator owner in one transaction.
create or replace function public.create_gamou_event(
  p_name text,
  p_event_date date,
  p_location text,
  p_guest_limit integer default 999
)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  v_event_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if p_guest_limit < 1 or p_guest_limit > 999 then
    raise exception 'Guest limit must be between 1 and 999';
  end if;

  insert into public.events (name, event_date, location, guest_limit, created_by)
  values (trim(p_name), p_event_date, trim(coalesce(p_location, '')), p_guest_limit, auth.uid())
  returning id into v_event_id;

  insert into public.event_members (event_id, user_id, role)
  values (v_event_id, auth.uid(), 'owner');

  insert into public.guest_counts (event_id) values (v_event_id);
  return v_event_id;
end;
$$;

-- Atomic +1/-1 prevents simultaneous check-ins from overwriting one another.
create or replace function public.adjust_guest_count(p_event_id uuid, p_delta integer)
returns integer
language plpgsql security definer set search_path = public
as $$
declare
  v_count integer;
begin
  if not public.is_event_member(p_event_id) then
    raise exception 'Not an event member' using errcode = '42501';
  end if;
  if p_delta not in (-1, 1) then
    raise exception 'Delta must be -1 or 1';
  end if;

  update public.guest_counts
  set arrived_count = greatest(0, arrived_count + p_delta),
      updated_by = auth.uid(),
      updated_at = now()
  where event_id = p_event_id
  returning arrived_count into v_count;

  if v_count is null then
    raise exception 'Guest counter not found';
  end if;
  return v_count;
end;
$$;

revoke all on function public.create_gamou_event(text, date, text, integer) from public;
revoke all on function public.adjust_guest_count(uuid, integer) from public;
grant execute on function public.create_gamou_event(text, date, text, integer) to authenticated;
grant execute on function public.adjust_guest_count(uuid, integer) to authenticated;

-- Enforce membership and role access at the database, not just in the UI.
alter table public.events enable row level security;
alter table public.event_members enable row level security;
alter table public.teams enable row level security;
alter table public.team_members enable row level security;
alter table public.tasks enable row level security;
alter table public.guest_counts enable row level security;
alter table public.program_items enable row level security;
alter table public.logistics_items enable row level security;
alter table public.budget_entries enable row level security;
alter table public.incidents enable row level security;

grant select, update on public.events to authenticated;
-- Membership changes are deliberately not allowed through the client API.
-- The event creator is enrolled by create_gamou_event(); invitations/admin changes
-- will be added through a constrained RPC rather than direct role writes.
grant select on public.event_members to authenticated;
grant select, insert, update, delete on public.teams to authenticated;
grant select, insert, update, delete on public.team_members to authenticated;
grant select, insert, update, delete on public.tasks to authenticated;
grant select on public.guest_counts to authenticated;
grant select, insert, update, delete on public.program_items to authenticated;
grant select, insert, update, delete on public.logistics_items to authenticated;
grant select, insert, update, delete on public.budget_entries to authenticated;
grant select, insert, update on public.incidents to authenticated;

create policy events_member_read on public.events for select to authenticated
  using (public.is_event_member(id));
create policy events_owner_update on public.events for update to authenticated
  using (public.has_event_role(id, array['owner','coordinator']::public.event_role[]))
  with check (public.has_event_role(id, array['owner','coordinator']::public.event_role[]));

create policy event_members_read on public.event_members for select to authenticated
  using (user_id = auth.uid() or public.is_event_member(event_id));
create policy teams_member_read on public.teams for select to authenticated
  using (public.is_event_member(event_id));
create policy teams_coordinator_manage on public.teams for all to authenticated
  using (public.has_event_role(event_id, array['owner','coordinator']::public.event_role[]))
  with check (public.has_event_role(event_id, array['owner','coordinator']::public.event_role[]));

create policy team_members_read on public.team_members for select to authenticated
  using (public.is_team_member(team_id) or exists (
    select 1 from public.teams t where t.id = team_id and public.is_event_member(t.event_id)
  ));
create policy team_members_coordinator_manage on public.team_members for all to authenticated
  using (exists (select 1 from public.teams t where t.id = team_id and public.has_event_role(t.event_id, array['owner','coordinator']::public.event_role[])))
  with check (exists (select 1 from public.teams t where t.id = team_id and public.has_event_role(t.event_id, array['owner','coordinator']::public.event_role[])));

create policy tasks_event_read on public.tasks for select to authenticated
  using (public.is_event_member(event_id));
create policy tasks_team_create on public.tasks for insert to authenticated
  with check (
    created_by = auth.uid()
    and public.is_event_member(event_id)
    and (
      public.has_event_role(event_id, array['owner','coordinator']::public.event_role[])
      or (team_id is not null and public.is_team_member_for_event(team_id, event_id))
    )
  );
create policy tasks_team_update on public.tasks for update to authenticated
  using (
    public.is_event_member(event_id)
    and (
      public.has_event_role(event_id, array['owner','coordinator']::public.event_role[])
      or (team_id is not null and public.is_team_member_for_event(team_id, event_id))
    )
  )
  with check (
    public.is_event_member(event_id)
    and (
      public.has_event_role(event_id, array['owner','coordinator']::public.event_role[])
      or (team_id is not null and public.is_team_member_for_event(team_id, event_id))
    )
  );
create policy tasks_coordinator_delete on public.tasks for delete to authenticated
  using (public.has_event_role(event_id, array['owner','coordinator']::public.event_role[]));

create policy guest_counts_member_read on public.guest_counts for select to authenticated
  using (public.is_event_member(event_id));

create policy program_member_read on public.program_items for select to authenticated
  using (public.is_event_member(event_id));
create policy program_coordinator_manage on public.program_items for all to authenticated
  using (public.has_event_role(event_id, array['owner','coordinator']::public.event_role[]))
  with check (public.has_event_role(event_id, array['owner','coordinator']::public.event_role[]));

create policy logistics_member_read on public.logistics_items for select to authenticated
  using (public.is_event_member(event_id));
create policy logistics_coordinator_manage on public.logistics_items for all to authenticated
  using (
    public.has_event_role(event_id, array['owner','coordinator']::public.event_role[])
    or (team_id is not null and public.is_team_member_for_event(team_id, event_id))
  )
  with check (
    public.is_event_member(event_id)
    and (
      public.has_event_role(event_id, array['owner','coordinator']::public.event_role[])
      or (team_id is not null and public.is_team_member_for_event(team_id, event_id))
    )
  );

create policy budget_coord_read on public.budget_entries for select to authenticated
  using (public.has_event_role(event_id, array['owner','coordinator']::public.event_role[]));
create policy budget_coord_manage on public.budget_entries for all to authenticated
  using (public.has_event_role(event_id, array['owner','coordinator']::public.event_role[]))
  with check (public.has_event_role(event_id, array['owner','coordinator']::public.event_role[]));

create policy incidents_member_report on public.incidents for insert to authenticated
  with check (public.is_event_member(event_id) and reported_by = auth.uid());
create policy incidents_coord_or_reporter_read on public.incidents for select to authenticated
  using (
    reported_by = auth.uid()
    or public.has_event_role(event_id, array['owner','coordinator','team_lead']::public.event_role[])
  );
create policy incidents_coord_manage on public.incidents for update to authenticated
  using (public.has_event_role(event_id, array['owner','coordinator','team_lead']::public.event_role[]))
  with check (public.has_event_role(event_id, array['owner','coordinator','team_lead']::public.event_role[]));

-- No anonymous access to Gamou event data.
revoke all on public.events, public.event_members, public.teams, public.team_members,
  public.tasks, public.guest_counts, public.program_items, public.logistics_items,
  public.budget_entries, public.incidents from anon;
