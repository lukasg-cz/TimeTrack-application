-- ============================================
-- TimeTrack – Initial Schema
-- ============================================

-- 1. PROFILES (rozšíření auth.users)
create table public.profiles (
  id uuid references auth.users(id) on delete cascade primary key,
  email text not null,
  full_name text not null default '',
  role text not null default 'worker' check (role in ('worker', 'client')),
  auto_pause_minutes integer not null default 10 check (auto_pause_minutes >= 5 and auto_pause_minutes <= 30),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. PROJECTS
create table public.projects (
  id uuid default gen_random_uuid() primary key,
  name text not null,
  hourly_rate numeric(10,2) not null default 250.00,
  currency text not null default 'CZK',
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 3. PROJECT MEMBERS
create table public.project_members (
  id uuid default gen_random_uuid() primary key,
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null check (role in ('worker', 'client')),
  created_at timestamptz not null default now(),
  unique(project_id, user_id)
);

-- 4. WORK SESSIONS
create table public.work_sessions (
  id uuid default gen_random_uuid() primary key,
  project_id uuid not null references public.projects(id) on delete cascade,
  worker_id uuid not null references public.profiles(id) on delete cascade,
  reviewer_id uuid references public.profiles(id) on delete set null,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  total_seconds integer not null default 0,
  status text not null default 'running' check (status in ('running', 'paused', 'auto_paused', 'completed', 'approved', 'disputed')),
  approved_seconds integer,
  worker_note text,
  reviewer_note text,
  auto_stopped_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 5. PAUSES
create table public.pauses (
  id uuid default gen_random_uuid() primary key,
  session_id uuid not null references public.work_sessions(id) on delete cascade,
  paused_at timestamptz not null default now(),
  resumed_at timestamptz,
  is_automatic boolean not null default false
);

-- 6. ACTIVITY LOGS
create table public.activity_logs (
  id uuid default gen_random_uuid() primary key,
  session_id uuid not null references public.work_sessions(id) on delete cascade,
  timestamp timestamptz not null default now(),
  activity_type text not null default 'heartbeat' check (activity_type in ('heartbeat', 'manual_pause', 'manual_resume', 'auto_pause', 'start', 'stop'))
);

-- ============================================
-- INDEXES
-- ============================================
create index idx_work_sessions_worker_date on public.work_sessions(worker_id, started_at desc);
create index idx_work_sessions_project_status on public.work_sessions(project_id, status);
create index idx_work_sessions_pending on public.work_sessions(status) where status = 'completed';
create index idx_pauses_session on public.pauses(session_id);
create index idx_activity_logs_session on public.activity_logs(session_id, timestamp desc);
create index idx_project_members_user on public.project_members(user_id);
create index idx_project_members_project on public.project_members(project_id);

-- ============================================
-- FUNCTIONS
-- ============================================

create or replace function public.update_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

create trigger tr_profiles_updated_at
  before update on public.profiles
  for each row execute function public.update_updated_at();

create trigger tr_work_sessions_updated_at
  before update on public.work_sessions
  for each row execute function public.update_updated_at();

create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, email, full_name, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    coalesce(new.raw_user_meta_data->>'role', 'worker')
  );
  return new;
end;
$$ language plpgsql security definer;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============================================
-- ROW LEVEL SECURITY
-- ============================================
alter table public.profiles enable row level security;
alter table public.projects enable row level security;
alter table public.project_members enable row level security;
alter table public.work_sessions enable row level security;
alter table public.pauses enable row level security;
alter table public.activity_logs enable row level security;

create policy "Users can view own profile" on public.profiles
  for select using (auth.uid() = id);
create policy "Users can update own profile" on public.profiles
  for update using (auth.uid() = id);

create policy "Members can view projects" on public.projects
  for select using (
    exists (
      select 1 from public.project_members
      where project_members.project_id = projects.id
      and project_members.user_id = auth.uid()
    )
  );
create policy "Clients can update projects" on public.projects
  for update using (
    exists (
      select 1 from public.project_members
      where project_members.project_id = projects.id
      and project_members.user_id = auth.uid()
      and project_members.role = 'client'
    )
  );

create policy "Members can view project members" on public.project_members
  for select using (
    exists (
      select 1 from public.project_members pm
      where pm.project_id = project_members.project_id
      and pm.user_id = auth.uid()
    )
  );
create policy "Clients can manage members" on public.project_members
  for all using (
    exists (
      select 1 from public.project_members pm
      where pm.project_id = project_members.project_id
      and pm.user_id = auth.uid()
      and pm.role = 'client'
    )
  );

create policy "Workers can view own sessions" on public.work_sessions
  for select using (worker_id = auth.uid());
create policy "Workers can insert own sessions" on public.work_sessions
  for insert with check (worker_id = auth.uid());
create policy "Workers can update own sessions" on public.work_sessions
  for update using (worker_id = auth.uid());
create policy "Clients can view project sessions" on public.work_sessions
  for select using (
    exists (
      select 1 from public.project_members
      where project_members.project_id = work_sessions.project_id
      and project_members.user_id = auth.uid()
      and project_members.role = 'client'
    )
  );
create policy "Clients can update project sessions" on public.work_sessions
  for update using (
    exists (
      select 1 from public.project_members
      where project_members.project_id = work_sessions.project_id
      and project_members.user_id = auth.uid()
      and project_members.role = 'client'
    )
  );

create policy "Users can view pauses" on public.pauses
  for select using (
    exists (
      select 1 from public.work_sessions ws
      where ws.id = pauses.session_id
      and (
        ws.worker_id = auth.uid()
        or exists (
          select 1 from public.project_members pm
          where pm.project_id = ws.project_id
          and pm.user_id = auth.uid()
          and pm.role = 'client'
        )
      )
    )
  );
create policy "Workers can insert pauses" on public.pauses
  for insert with check (
    exists (
      select 1 from public.work_sessions ws
      where ws.id = pauses.session_id
      and ws.worker_id = auth.uid()
    )
  );
create policy "Workers can update pauses" on public.pauses
  for update using (
    exists (
      select 1 from public.work_sessions ws
      where ws.id = pauses.session_id
      and ws.worker_id = auth.uid()
    )
  );

create policy "Users can view activity logs" on public.activity_logs
  for select using (
    exists (
      select 1 from public.work_sessions ws
      where ws.id = activity_logs.session_id
      and (
        ws.worker_id = auth.uid()
        or exists (
          select 1 from public.project_members pm
          where pm.project_id = ws.project_id
          and pm.user_id = auth.uid()
          and pm.role = 'client'
        )
      )
    )
  );
create policy "Workers can insert activity logs" on public.activity_logs
  for insert with check (
    exists (
      select 1 from public.work_sessions ws
      where ws.id = activity_logs.session_id
      and ws.worker_id = auth.uid()
    )
  );

-- ============================================
-- SEED DATA (spusť ručně po registraci uživatelů)
-- ============================================
-- Po registraci dvou uživatelů (worker + client) spusť:
--
-- insert into public.projects (id, name, hourly_rate, currency)
-- values ('00000000-0000-0000-0000-000000000001', 'Hlavní projekt', 250.00, 'CZK');
--
-- insert into public.project_members (project_id, user_id, role)
-- values
--   ('00000000-0000-0000-0000-000000000001', '<CLIENT_USER_ID>', 'client'),
--   ('00000000-0000-0000-0000-000000000001', '<WORKER_USER_ID>', 'worker');
