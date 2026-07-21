-- ============================================
-- TimeTrack – Auto-schválení po 48 hodinách
-- ============================================
-- 1) Sessions: completed bez reakce klienta → approved
-- 2) Změny projektu: pending bez reakce vykonavatele → apply + approved

create or replace function public.auto_approve_stale_items()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sessions int := 0;
  v_changes int := 0;
  v_req record;
begin
  -- Sessions čekající > 48h od ukončení
  with updated as (
    update public.work_sessions
    set
      status = 'approved',
      approved_seconds = total_seconds,
      reviewer_note = coalesce(
        reviewer_note,
        'Automaticky schváleno po 48 hodinách bez reakce zadavatele.'
      ),
      updated_at = now()
    where status = 'completed'
      and ended_at is not null
      and ended_at <= now() - interval '48 hours'
    returning id
  )
  select count(*)::int into v_sessions from updated;

  -- Návrhy změn projektu čekající > 48h
  for v_req in
    select *
    from public.project_change_requests
    where status = 'pending'
      and created_at <= now() - interval '48 hours'
    for update
  loop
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
      reviewed_at = now(),
      worker_note = coalesce(
        worker_note,
        'Automaticky schváleno po 48 hodinách bez reakce vykonavatele.'
      )
    where id = v_req.id;

    v_changes := v_changes + 1;
  end loop;

  return jsonb_build_object(
    'sessions_approved', v_sessions,
    'project_changes_approved', v_changes
  );
end;
$$;

grant execute on function public.auto_approve_stale_items() to authenticated;
grant execute on function public.auto_approve_stale_items() to service_role;

-- Volitelné: pokud máš pg_cron v Supabase, odkomentuj:
-- select cron.schedule(
--   'timetrack-auto-approve',
--   '0 * * * *',
--   $$ select public.auto_approve_stale_items(); $$
-- );
