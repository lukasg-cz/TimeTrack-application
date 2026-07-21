-- ============================================
-- TimeTrack – RLS fixes + helpers (usable MVP)
-- ============================================

-- Helpers to avoid recursive RLS on project_members
create or replace function public.is_project_member(p_project_id uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public.project_members
    where project_id = p_project_id
      and user_id = auth.uid()
  );
$$;

create or replace function public.is_project_client(p_project_id uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public.project_members
    where project_id = p_project_id
      and user_id = auth.uid()
      and role = 'client'
  );
$$;

-- Lookup profile by email for inviting members (clients only)
create or replace function public.find_profile_by_email(p_email text)
returns table (id uuid, email text, full_name text, role text)
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (
    select 1 from public.project_members
    where user_id = auth.uid() and role = 'client'
  ) then
    raise exception 'Nemáte oprávnění';
  end if;

  return query
  select p.id, p.email, p.full_name, p.role
  from public.profiles p
  where lower(p.email) = lower(trim(p_email))
  limit 1;
end;
$$;

grant execute on function public.is_project_member(uuid) to authenticated;
grant execute on function public.is_project_client(uuid) to authenticated;
grant execute on function public.find_profile_by_email(text) to authenticated;

-- Fix recursive project_members policies
drop policy if exists "Members can view project members" on public.project_members;
drop policy if exists "Clients can manage members" on public.project_members;

create policy "Members can view project members" on public.project_members
  for select using (public.is_project_member(project_id));

create policy "Clients can manage members" on public.project_members
  for all using (public.is_project_client(project_id))
  with check (public.is_project_client(project_id));

-- Fix projects policies to use helpers
drop policy if exists "Members can view projects" on public.projects;
drop policy if exists "Clients can update projects" on public.projects;

create policy "Members can view projects" on public.projects
  for select using (public.is_project_member(id));

create policy "Clients can update projects" on public.projects
  for update using (public.is_project_client(id));

-- Allow viewing profiles of project peers (needed for member list)
drop policy if exists "Users can view own profile" on public.profiles;
drop policy if exists "Users can view project peer profiles" on public.profiles;

create policy "Users can view own profile" on public.profiles
  for select using (auth.uid() = id);

create policy "Users can view project peer profiles" on public.profiles
  for select using (
    exists (
      select 1
      from public.project_members me
      join public.project_members peer on peer.project_id = me.project_id
      where me.user_id = auth.uid()
        and peer.user_id = profiles.id
    )
  );

-- Keep create_project available (idempotent)
create or replace function public.create_project(
  p_name text,
  p_hourly_rate numeric default 250,
  p_currency text default 'CZK'
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_project_id uuid;
  v_role text;
begin
  select role into v_role from public.profiles where id = auth.uid();

  if v_role is null then
    raise exception 'Profil nenalezen';
  end if;

  if v_role != 'client' then
    raise exception 'Pouze zadavatel může vytvořit projekt';
  end if;

  insert into public.projects (name, hourly_rate, currency)
  values (p_name, p_hourly_rate, p_currency)
  returning id into v_project_id;

  insert into public.project_members (project_id, user_id, role)
  values (v_project_id, auth.uid(), 'client');

  return v_project_id;
end;
$$;

grant execute on function public.create_project(text, numeric, text) to authenticated;
