-- ============================================
-- TimeTrack – Demo účty BEZ projektu (Varianta B)
-- ============================================
-- Vytvoří jen 2 účty. Projekt propojíte přes aplikaci:
-- Nastavení → Vytvořit projekt → Přidat vykonavatele emailem
--
-- Před spuštěním: 001_initial_schema.sql + 002_create_project_function.sql

create extension if not exists pgcrypto;

-- VYKONAVATEL: worker@timetrack.cz / Worker123!
insert into auth.users (
  id, instance_id, aud, role, email, encrypted_password,
  email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
  created_at, updated_at, confirmation_token, recovery_token,
  email_change_token_new, email_change
)
values (
  '11111111-1111-1111-1111-111111111111',
  '00000000-0000-0000-0000-000000000000',
  'authenticated', 'authenticated', 'worker@timetrack.cz',
  crypt('Worker123!', gen_salt('bf')), now(),
  '{"provider":"email","providers":["email"]}',
  '{"full_name":"Jan Vykonavatel","role":"worker"}',
  now(), now(), '', '', '', ''
)
on conflict (id) do nothing;

insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
values (
  '11111111-1111-1111-1111-111111111111',
  '11111111-1111-1111-1111-111111111111',
  '11111111-1111-1111-1111-111111111111',
  '{"sub":"11111111-1111-1111-1111-111111111111","email":"worker@timetrack.cz"}'::jsonb,
  'email', now(), now(), now()
)
on conflict do nothing;

-- ZADAVATEL: client@timetrack.cz / Client123!
insert into auth.users (
  id, instance_id, aud, role, email, encrypted_password,
  email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
  created_at, updated_at, confirmation_token, recovery_token,
  email_change_token_new, email_change
)
values (
  '22222222-2222-2222-2222-222222222222',
  '00000000-0000-0000-0000-000000000000',
  'authenticated', 'authenticated', 'client@timetrack.cz',
  crypt('Client123!', gen_salt('bf')), now(),
  '{"provider":"email","providers":["email"]}',
  '{"full_name":"Petr Zadavatel","role":"client"}',
  now(), now(), '', '', '', ''
)
on conflict (id) do nothing;

insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
values (
  '22222222-2222-2222-2222-222222222222',
  '22222222-2222-2222-2222-222222222222',
  '22222222-2222-2222-2222-222222222222',
  '{"sub":"22222222-2222-2222-2222-222222222222","email":"client@timetrack.cz"}'::jsonb,
  'email', now(), now(), now()
)
on conflict do nothing;

insert into public.profiles (id, email, full_name, role)
values
  ('11111111-1111-1111-1111-111111111111', 'worker@timetrack.cz', 'Jan Vykonavatel', 'worker'),
  ('22222222-2222-2222-2222-222222222222', 'client@timetrack.cz', 'Petr Zadavatel', 'client')
on conflict (id) do update set
  email = excluded.email,
  full_name = excluded.full_name,
  role = excluded.role;

-- Projekt zde NENÍ – vytvoříte ho v aplikaci (Varianta B)
