-- =====================================================================
-- SMART SCHOOL v5 - Multi-school secure login
-- Run ONCE in Supabase -> SQL Editor, AFTER 001 and 002.
-- Purely additive: koi table/record delete ya overwrite nahi hota.
-- Safe to re-run (idempotent).
-- =====================================================================
create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- 1) Schools: public School Code, active flag, listing flag, session timeout
-- ---------------------------------------------------------------------
alter table public.schools add column if not exists school_code text;
alter table public.schools add column if not exists is_active boolean not null default true;
alter table public.schools add column if not exists listed_publicly boolean not null default true;
alter table public.schools add column if not exists session_timeout_minutes int not null default 30;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'schools_session_timeout_chk') then
    alter table public.schools add constraint schools_session_timeout_chk check (session_timeout_minutes between 5 and 480);
  end if;
end $$;

create or replace function public.gen_school_code() returns text language plpgsql as $$
declare c text; i int := 0;
begin
  loop
    c := 'SS-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));
    exit when not exists (select 1 from public.schools where school_code = c);
    i := i + 1; if i > 20 then raise exception 'School code generate nahi ho saka'; end if;
  end loop;
  return c;
end $$;

-- Purane schools ko code mil jata hai (koi record badalta nahi, sirf naya column bharta hai)
update public.schools set school_code = public.gen_school_code() where school_code is null;
alter table public.schools alter column school_code set default public.gen_school_code();
alter table public.schools alter column school_code set not null;
create unique index if not exists schools_school_code_uq on public.schools (school_code);

-- Client in naye columns ko kabhi change nahi kar sakta (column-level grants sirf purane columns par hain).
-- Un ko sirf neeche ke security-definer functions badalte hain.

-- ---------------------------------------------------------------------
-- 2) current_school_id(): suspended school ka user foran data se bahar
--    (RLS har table par isi function se chalti hai, is liye ek jagah tabdeeli kaafi hai)
-- ---------------------------------------------------------------------
create or replace function public.current_school_id() returns uuid language sql stable security definer set search_path = public as
$$ select p.school_id from public.profiles p join public.schools s on s.id = p.school_id where p.id = auth.uid() and s.is_active $$;

-- ---------------------------------------------------------------------
-- 3) Public school list (login page). Sirf naam/shehar/type/code - koi private data nahi, koi UUID nahi.
-- ---------------------------------------------------------------------
create or replace function public.public_schools()
returns table (school_code text, name text, city text, school_type text)
language sql stable security definer set search_path = public as
$$ select s.school_code, s.name, s.city, s.school_type from public.schools s where s.is_active and s.listed_publicly order by s.name $$;

create or replace function public.public_school_by_code(p_code text)
returns table (school_code text, name text, city text, school_type text)
language sql stable security definer set search_path = public as
$$ select s.school_code, s.name, s.city, s.school_type from public.schools s where s.is_active and s.school_code = upper(btrim(p_code)) $$;

revoke all on function public.public_schools() from public;
revoke all on function public.public_school_by_code(text) from public;
grant execute on function public.public_schools() to anon, authenticated;
grant execute on function public.public_school_by_code(text) to anon, authenticated;

-- ---------------------------------------------------------------------
-- 4) Login attempts + lockout (sirf server/service_role; browser ko koi access nahi)
-- ---------------------------------------------------------------------
create table if not exists public.login_attempts (
  id bigint generated always as identity primary key,
  school_id uuid references public.schools(id) on delete cascade,   -- null = platform admin login
  email text not null,
  ip text,
  success boolean not null,
  reason text,
  created_at timestamptz not null default now()
);
create index if not exists login_attempts_email_idx on public.login_attempts (school_id, email, created_at desc);
create index if not exists login_attempts_ip_idx on public.login_attempts (ip, created_at desc);
alter table public.login_attempts enable row level security;   -- koi policy nahi => authenticated/anon ko kuch nahi milta
revoke all on public.login_attempts from anon, authenticated;

-- Kitne second lock baqi hain (0 = login allowed).
-- Rule: 5 ghalat koshishein (pichli kamyab login ke baad, 15 min ke andar) => us school+email par 15 min lock.
--       Ek IP se 20 ghalat koshishein 15 min mein => us IP par lock.
create or replace function public.login_lock_seconds(p_school uuid, p_email text, p_ip text, p_max int default 5, p_window int default 15)
returns int language plpgsql security definer set search_path = public as $$
declare last_ok timestamptz; n int; last_fail timestamptz; ip_n int; ret int := 0; e text := lower(btrim(p_email));
begin
  select max(created_at) into last_ok from public.login_attempts where success and email = e and school_id is not distinct from p_school;
  select count(*), max(created_at) into n, last_fail from public.login_attempts
    where not success and email = e and school_id is not distinct from p_school
      and created_at > greatest(coalesce(last_ok, '-infinity'::timestamptz), now() - make_interval(mins => p_window));
  if n >= p_max then ret := greatest(ret, ceil(extract(epoch from (last_fail + make_interval(mins => p_window) - now())))::int); end if;
  if p_ip is not null and p_ip <> 'unknown' then
    select count(*), max(created_at) into ip_n, last_fail from public.login_attempts
      where not success and ip = p_ip and created_at > now() - make_interval(mins => p_window);
    if ip_n >= p_max * 4 then ret := greatest(ret, ceil(extract(epoch from (last_fail + make_interval(mins => p_window) - now())))::int); end if;
  end if;
  return greatest(ret, 0);
end $$;

create or replace function public.record_login_attempt(p_school uuid, p_email text, p_ip text, p_success boolean, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
begin
  insert into public.login_attempts(school_id, email, ip, success, reason)
  values (p_school, lower(btrim(p_email)), left(p_ip, 64), p_success, left(p_reason, 60));
  if random() < 0.02 then delete from public.login_attempts where created_at < now() - interval '60 days'; end if;
end $$;

revoke all on function public.login_lock_seconds(uuid, text, text, int, int) from public, anon, authenticated;
revoke all on function public.record_login_attempt(uuid, text, text, boolean, text) from public, anon, authenticated;
grant execute on function public.login_lock_seconds(uuid, text, text, int, int) to service_role;
grant execute on function public.record_login_attempt(uuid, text, text, boolean, text) to service_role;

-- ---------------------------------------------------------------------
-- 5) School admin tools (sirf apne school par; school_id hamesha server se, parameter se nahi)
-- ---------------------------------------------------------------------
create or replace function public.school_login_failures()
returns table (created_at timestamptz, email text, ip text, success boolean, reason text)
language plpgsql stable security definer set search_path = public as $$
begin
  if public.current_school_id() is null or not public.is_admin() then raise exception 'Not allowed'; end if;
  return query select a.created_at, a.email, a.ip, a.success, a.reason from public.login_attempts a
    where a.school_id = public.current_school_id() order by a.created_at desc limit 50;
end $$;

-- Locked user ko foran unlock karna (sirf usi school ke email ke liye)
create or replace function public.unlock_user(p_email text) returns void language plpgsql security definer set search_path = public as $$
declare sid uuid := public.current_school_id();
begin
  if sid is null or not public.is_admin() then raise exception 'Not allowed'; end if;
  delete from public.login_attempts where school_id = sid and email = lower(btrim(p_email)) and not success;
  insert into public.audit_logs(school_id, user_id, table_name, action, row_id) values (sid, auth.uid(), 'login_attempts', 'UNLOCK_USER', null);
end $$;

create or replace function public.set_session_timeout(p_minutes int) returns void language plpgsql security definer set search_path = public as $$
declare sid uuid := public.current_school_id();
begin
  if sid is null or public.current_role_name() not in ('school_owner', 'administrator') then raise exception 'Not allowed'; end if;
  if p_minutes is null or p_minutes < 5 or p_minutes > 480 then raise exception 'Timeout 5 se 480 minute ke darmiyan ho'; end if;
  update public.schools set session_timeout_minutes = p_minutes where id = sid;
  insert into public.audit_logs(school_id, user_id, table_name, action, row_id) values (sid, auth.uid(), 'schools', 'SET_SESSION_TIMEOUT', sid);
end $$;

create or replace function public.set_school_listing(p_listed boolean) returns void language plpgsql security definer set search_path = public as $$
declare sid uuid := public.current_school_id();
begin
  if sid is null or public.current_role_name() <> 'school_owner' then raise exception 'Sirf School Owner'; end if;
  update public.schools set listed_publicly = coalesce(p_listed, true) where id = sid;
  insert into public.audit_logs(school_id, user_id, table_name, action, row_id) values (sid, auth.uid(), 'schools', 'SET_LISTING', sid);
end $$;

-- ---------------------------------------------------------------------
-- 6) Platform admin: school suspend / activate
-- ---------------------------------------------------------------------
create or replace function public.admin_set_school_active(p_school uuid, p_active boolean) returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_super_admin() then raise exception 'Not allowed'; end if;
  update public.schools set is_active = p_active where id = p_school;
  insert into public.audit_logs(school_id, user_id, table_name, action, row_id) values (p_school, auth.uid(), 'schools', case when p_active then 'ACTIVATE' else 'SUSPEND' end, p_school);
end $$;

revoke all on function public.school_login_failures() from public, anon;
revoke all on function public.unlock_user(text) from public, anon;
revoke all on function public.set_session_timeout(int) from public, anon;
revoke all on function public.set_school_listing(boolean) from public, anon;
revoke all on function public.admin_set_school_active(uuid, boolean) from public, anon;
grant execute on function public.school_login_failures() to authenticated;
grant execute on function public.unlock_user(text) to authenticated;
grant execute on function public.set_session_timeout(int) to authenticated;
grant execute on function public.set_school_listing(boolean) to authenticated;
grant execute on function public.admin_set_school_active(uuid, boolean) to authenticated;

-- ---------------------------------------------------------------------
-- 7) Post-migration verification (Messages/Notices tab mein dekhein)
-- ---------------------------------------------------------------------
do $$
declare n_schools int; n_nocode int; n_orphans int; n_noschool_rows int;
begin
  select count(*) into n_schools from public.schools;
  select count(*) into n_nocode from public.schools where school_code is null;
  select count(*) into n_orphans from public.profiles where school_id is null and role <> 'super_admin';
  select count(*) into n_noschool_rows from public.students where school_id is null;
  raise notice 'VERIFY: % schools, % without code (must be 0)', n_schools, n_nocode;
  raise notice 'VERIFY: % non-super-admin profiles WITHOUT a school (must be 0; fix manually, do not guess)', n_orphans;
  raise notice 'VERIFY: % students without school_id (must be 0)', n_noschool_rows;
end $$;
