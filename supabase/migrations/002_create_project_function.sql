-- ============================================
-- TimeTrack – Vytvoření projektu z aplikace
-- ============================================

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
