-- ============================================
-- TimeTrack – Schvalování změn projektu vykonavatelem
-- ============================================

create table if not exists public.project_change_requests (
  id uuid default gen_random_uuid() primary key,
  project_id uuid not null references public.projects(id) on delete cascade,
  requested_by uuid not null references public.profiles(id) on delete cascade,
  reviewed_by uuid references public.profiles(id) on delete set null,
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected')),
  -- aktuální hodnoty (snapshot v momentě návrhu)
  current_name text not null,
  current_hourly_rate numeric(10,2) not null,
  current_currency text not null,
  current_is_active boolean not null,
  -- navrhované hodnoty
  proposed_name text not null,
  proposed_hourly_rate numeric(10,2) not null,
  proposed_currency text not null,
  proposed_is_active boolean not null,
  client_note text,
  worker_note text,
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);

create index if not exists idx_project_change_requests_project_status
  on public.project_change_requests(project_id, status);

create index if not exists idx_project_change_requests_pending
  on public.project_change_requests(status)
  where status = 'pending';

-- Max jedna čekající žádost na projekt
create unique index if not exists idx_project_change_requests_one_pending
  on public.project_change_requests(project_id)
  where status = 'pending';

alter table public.project_change_requests enable row level security;

create policy "Members can view change requests" on public.project_change_requests
  for select using (public.is_project_member(project_id));

create policy "Clients can create change requests" on public.project_change_requests
  for insert with check (
    public.is_project_client(project_id)
    and requested_by = auth.uid()
  );

-- Zadavatel může nahradit / zrušit vlastní čekající návrh
create policy "Clients can update own pending requests" on public.project_change_requests
  for update using (
    public.is_project_client(project_id)
    and requested_by = auth.uid()
    and status = 'pending'
  );

create policy "Workers can update change requests" on public.project_change_requests
  for update using (
    exists (
      select 1 from public.project_members pm
      where pm.project_id = project_change_requests.project_id
        and pm.user_id = auth.uid()
        and pm.role = 'worker'
    )
  );

-- Aplikace schválené změny (security definer)
create or replace function public.apply_project_change_request(
  p_request_id uuid,
  p_action text,
  p_worker_note text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_req public.project_change_requests%rowtype;
  v_is_worker boolean;
begin
  if p_action not in ('approve', 'reject') then
    raise exception 'Neplatná akce';
  end if;

  select * into v_req
  from public.project_change_requests
  where id = p_request_id
  for update;

  if not found then
    raise exception 'Žádost nenalezena';
  end if;

  if v_req.status <> 'pending' then
    raise exception 'Žádost už byla vyřízena';
  end if;

  select exists (
    select 1 from public.project_members
    where project_id = v_req.project_id
      and user_id = auth.uid()
      and role = 'worker'
  ) into v_is_worker;

  if not v_is_worker then
    raise exception 'Pouze vykonavatel může schválit změny projektu';
  end if;

  if p_action = 'reject' then
    update public.project_change_requests
    set
      status = 'rejected',
      reviewed_by = auth.uid(),
      reviewed_at = now(),
      worker_note = p_worker_note
    where id = p_request_id;
    return;
  end if;

  -- approve → aplikuj na projekt
  update public.projects
  set
    name = v_req.proposed_name,
    hourly_rate = v_req.proposed_hourly_rate,
    currency = v_req.proposed_currency,
    is_active = v_req.proposed_is_active
  where id = v_req.project_id;

  update public.project_change_requests
  set
    status = 'approved',
    reviewed_by = auth.uid(),
    reviewed_at = now(),
    worker_note = p_worker_note
  where id = p_request_id;
end;
$$;

grant execute on function public.apply_project_change_request(uuid, text, text) to authenticated;
