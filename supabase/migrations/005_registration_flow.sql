-- =====================================================================
-- SMART SCHOOL v7 - Three-step registration:  School -> Class -> Students
-- Run ONCE in Supabase -> SQL Editor, AFTER 001, 002, 003 and 004_examination_system.
-- Purely additive and safe to re-run (idempotent): no table, column, row or
-- policy of the earlier migrations is dropped or rewritten.
--   * new columns only (schools / classes / students)
--   * duplicate protection (unique indexes) that never fails on old data
--   * server-side functions that take school_id from the logged-in session,
--     never from the browser, so one school can never write into another.
-- =====================================================================
create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- 1) SCHOOLS: principal name + unique school username
-- ---------------------------------------------------------------------
alter table public.schools add column if not exists principal_name text;
alter table public.schools add column if not exists username text;

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'schools_username_chk') then
    alter table public.schools add constraint schools_username_chk
      check (username is null or username ~ '^[a-z0-9][a-z0-9._-]{2,29}$');
  end if;
end $$;

-- Duplicate school protection (case-insensitive). Each index is created on its own so that
-- legacy rows that already collide only produce a NOTICE - the migration never fails.
do $$ begin
  create unique index if not exists schools_username_uq on public.schools (lower(username)) where username is not null;
exception when unique_violation then raise notice 'schools_username_uq skipped: duplicate usernames already exist';
end $$;
do $$ begin
  create unique index if not exists schools_email_uq on public.schools (lower(btrim(email)));
exception when unique_violation then raise notice 'schools_email_uq skipped: two schools already share one email - fix them, then re-run this file';
end $$;
do $$ begin
  create unique index if not exists schools_name_address_uq on public.schools (lower(btrim(name)), lower(btrim(coalesce(address, ''))));
exception when unique_violation then raise notice 'schools_name_address_uq skipped: two schools already share name + address - fix them, then re-run this file';
end $$;

-- Owners/administrators may correct the principal name later (username stays fixed: it is a login identity).
grant update (principal_name) on public.schools to authenticated;

-- A new school registration (browser sign-up, /api/register-school, or platform admin) fills the new columns too.
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
declare sid uuid; m jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
        pr text := nullif(btrim(m->>'principal_name'), '');
begin
  if m ? 'school_name' then
    insert into public.schools(name, email, phone, address, city, school_type, student_count, principal_name, username)
    values (btrim(m->>'school_name'), lower(btrim(new.email)), nullif(btrim(m->>'phone'), ''), nullif(btrim(m->>'address'), ''),
            nullif(btrim(m->>'city'), ''), m->>'school_type', nullif(m->>'student_count', '')::int, pr, nullif(lower(btrim(m->>'username')), ''))
    returning id into sid;
    insert into public.profiles(id, school_id, full_name, role)
    values (new.id, sid, coalesce(pr, nullif(btrim(m->>'full_name'), ''), m->>'school_name'), 'school_owner');
  end if;
  return new;
end $$;

-- Which of email / username / school(name+address) is already registered? (server only)
create or replace function public.school_registration_conflicts(p_email text, p_username text, p_name text, p_address text)
returns text[] language sql stable security definer set search_path = public as $$
  select array_remove(array[
    case when exists (select 1 from public.schools where lower(btrim(email)) = lower(btrim(p_email))) then 'email' end,
    case when nullif(btrim(p_username), '') is not null
              and exists (select 1 from public.schools where lower(username) = lower(btrim(p_username))) then 'username' end,
    case when exists (select 1 from public.schools where lower(btrim(name)) = lower(btrim(p_name))
                        and lower(btrim(coalesce(address, ''))) = lower(btrim(coalesce(p_address, '')))) then 'school' end
  ], null) $$;
revoke all on function public.school_registration_conflicts(text, text, text, text) from public, anon, authenticated;
grant execute on function public.school_registration_conflicts(text, text, text, text) to service_role;

-- Login page can open a school by School Code OR by School Username.
-- (A school hidden from the public list stays reachable by its School Code only.)
-- Same 5 columns as 004_examination_system (logo_path = public logo only), so the login-page logos keep working.
drop function if exists public.public_school_by_code(text);
create function public.public_school_by_code(p_code text)
returns table (school_code text, name text, city text, school_type text, logo_path text)
language sql stable security definer set search_path = public as $$
  select s.school_code, s.name, s.city, s.school_type, case when s.logo_path like 'pub:%' then s.logo_path end
  from public.schools s
  where s.is_active and (s.school_code = upper(btrim(p_code))
        or (s.listed_publicly and s.username is not null and s.username = lower(btrim(p_code)))) $$;
revoke all on function public.public_school_by_code(text) from public;
grant execute on function public.public_school_by_code(text) to anon, authenticated;

-- ---------------------------------------------------------------------
-- 2) CLASSES: class teacher, academic year, capacity
-- ---------------------------------------------------------------------
alter table public.classes add column if not exists class_teacher_name text;
alter table public.classes add column if not exists academic_year text;
alter table public.classes add column if not exists capacity int;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'classes_capacity_chk') then
    alter table public.classes add constraint classes_capacity_chk check (capacity is null or capacity between 1 and 1000);
  end if;
end $$;

-- ---------------------------------------------------------------------
-- 3) STUDENTS: parent email + unique admission number per school
-- ---------------------------------------------------------------------
alter table public.students add column if not exists parent_email text;

do $$ begin
  create unique index if not exists students_admission_no_uq on public.students (school_id, lower(btrim(admission_no)))
    where admission_no is not null and btrim(admission_no) <> '';
exception when unique_violation then
  raise notice 'students_admission_no_uq skipped: duplicate admission numbers already exist inside one school. Fix them, then re-run this file.';
end $$;

-- ---------------------------------------------------------------------
-- 4) STEP 2 - register_class(): school comes from the session, validated, duplicate-safe
-- ---------------------------------------------------------------------
create or replace function public.register_class(p_name text, p_section text, p_teacher text, p_year text, p_capacity int)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  sid uuid := public.current_school_id();
  nm  text := regexp_replace(btrim(coalesce(p_name, '')), '\s+', ' ', 'g');
  sec text := upper(btrim(coalesce(p_section, '')));
  tch text := regexp_replace(btrim(coalesce(p_teacher, '')), '\s+', ' ', 'g');
  yr  text := btrim(coalesce(p_year, ''));
  digits text; ord int; new_id uuid;
begin
  if sid is null or not public.is_admin() then
    raise exception 'Only the School Owner, Administrator or Principal can register classes.';
  end if;
  if nm = '' then raise exception 'Class name is required (for example: Class 1).'; end if;
  if char_length(nm) > 60 then raise exception 'Class name must be 60 characters or fewer.'; end if;
  if sec = '' then raise exception 'Section is required (for example: A).'; end if;
  if sec !~ '^[A-Z0-9]{1,10}$' then raise exception 'Section can only contain letters or numbers (up to 10), for example A, B or 1.'; end if;
  if tch = '' then raise exception 'Class teacher name is required.'; end if;
  if char_length(tch) > 120 then raise exception 'Class teacher name must be 120 characters or fewer.'; end if;
  if yr = '' then raise exception 'Academic year is required (for example: 2026-2027).'; end if;
  if yr !~ '^20[0-9]{2}(-(20)?[0-9]{2})?$' then raise exception 'Academic year must look like 2026 or 2026-2027.'; end if;
  if p_capacity is null then raise exception 'Total student capacity is required.'; end if;
  if p_capacity < 1 or p_capacity > 1000 then raise exception 'Total student capacity must be between 1 and 1000.'; end if;

  perform pg_advisory_xact_lock(hashtextextended('register:' || sid::text, 0));
  if exists (select 1 from public.classes where school_id = sid and lower(btrim(name)) = lower(nm) and upper(btrim(section)) = sec) then
    raise exception '% - Section % is already registered in your school.', nm, sec;
  end if;

  digits := nullif(regexp_replace(nm, '\D', '', 'g'), '');
  ord := case when digits is null then 0 else least(left(digits, 4)::int, 9999) end;   -- "Class 10" sorts after "Class 2"

  insert into public.classes(school_id, name, section, sort_order, class_teacher_name, academic_year, capacity)
  values (sid, nm, sec, ord, tch, yr, p_capacity) returning id into new_id;
  return jsonb_build_object('id', new_id, 'name', nm, 'section', sec);
end $$;

-- ---------------------------------------------------------------------
-- 5) STEP 3 - register_student(): saved inside the chosen class/section of YOUR school only
-- ---------------------------------------------------------------------
create or replace function public.register_student(
  p_class uuid, p_full_name text, p_father_name text, p_dob date, p_gender text, p_admission_no text,
  p_parent_contact text, p_parent_email text, p_address text, p_admission_date date, p_previous_school text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  sid  uuid := public.current_school_id();
  nm   text := regexp_replace(btrim(coalesce(p_full_name, '')), '\s+', ' ', 'g');
  fn   text := regexp_replace(btrim(coalesce(p_father_name, '')), '\s+', ' ', 'g');
  adm  text := btrim(coalesce(p_admission_no, ''));
  ph   text := btrim(coalesce(p_parent_contact, ''));
  em   text := lower(btrim(coalesce(p_parent_email, '')));
  addr text := btrim(coalesce(p_address, ''));
  prev text := nullif(btrim(coalesce(p_previous_school, '')), '');
  today date := public.today_pk();
  cls record; other_name text; used int; roll text; code text; new_id uuid; cname text;
begin
  if sid is null or not public.is_admin() then
    raise exception 'Only the School Owner, Administrator or Principal can register students.';
  end if;
  if p_class is null then raise exception 'Please choose the school, class and section first.'; end if;

  if nm = '' then raise exception 'Student full name is required.'; end if;
  if char_length(nm) > 120 then raise exception 'Student name must be 120 characters or fewer.'; end if;
  if fn = '' then raise exception 'Father''s name is required.'; end if;
  if char_length(fn) > 120 then raise exception 'Father''s name must be 120 characters or fewer.'; end if;
  if p_dob is null then raise exception 'Date of birth is required.'; end if;
  if p_dob > today - interval '1 year' then raise exception 'Date of birth is not valid (the student must be at least 1 year old).'; end if;
  if p_dob < today - interval '35 years' then raise exception 'Date of birth is not valid (older than 35 years).'; end if;
  if p_gender is null or p_gender not in ('Male', 'Female', 'Other') then raise exception 'Please choose a gender.'; end if;
  if adm = '' then raise exception 'Admission number is required.'; end if;
  if char_length(adm) > 40 then raise exception 'Admission number must be 40 characters or fewer.'; end if;
  if ph !~ '^\+?[0-9][0-9 -]{5,20}$' or length(regexp_replace(ph, '\D', '', 'g')) not between 10 and 15 then
    raise exception 'Parent contact number is not valid (use 10 to 15 digits, for example 0300-1234567).'; end if;
  if em !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or char_length(em) > 254 then raise exception 'Parent email address is not valid.'; end if;
  if addr = '' then raise exception 'Home address is required.'; end if;
  if char_length(addr) > 300 then raise exception 'Home address must be 300 characters or fewer.'; end if;
  if p_admission_date is null then raise exception 'Admission date is required.'; end if;
  if p_admission_date < p_dob then raise exception 'Admission date cannot be before the date of birth.'; end if;
  if p_admission_date > today + 365 then raise exception 'Admission date is too far in the future.'; end if;
  if prev is not null and char_length(prev) > 150 then raise exception 'Previous school name must be 150 characters or fewer.'; end if;

  -- one registration at a time per school: duplicate checks, capacity and roll number stay consistent
  perform pg_advisory_xact_lock(hashtextextended('register:' || sid::text, 0));

  select c.id, c.name, c.section, c.capacity into cls from public.classes c where c.id = p_class and c.school_id = sid;
  if cls.id is null then raise exception 'The selected class was not found in your school.'; end if;
  cname := cls.name || case when cls.section <> '' then ' - Section ' || cls.section else '' end;

  select s.full_name into other_name from public.students s
   where s.school_id = sid and lower(btrim(s.admission_no)) = lower(adm) limit 1;
  if other_name is not null then
    raise exception 'Admission number "%" is already used by % in your school. Each admission number must be unique.', adm, other_name;
  end if;
  if exists (select 1 from public.students where school_id = sid and class_id = p_class and status = 'active'
             and lower(btrim(full_name)) = lower(nm) and lower(btrim(coalesce(father_name, ''))) = lower(fn)) then
    raise exception '% (son/daughter of %) is already registered in %.', nm, fn, cname;
  end if;
  if cls.capacity is not null then
    select count(*) into used from public.students where school_id = sid and class_id = p_class and status = 'active';
    if used >= cls.capacity then
      raise exception '% is full (capacity %). Increase the class capacity or choose another section.', cname, cls.capacity;
    end if;
  end if;

  roll := public.next_roll_no(p_class);
  code := public.gen_student_code(sid);
  begin
    insert into public.students(school_id, full_name, student_code, father_name, dob, gender, admission_no, class_id, roll_no,
                                parent_contact, parent_email, address, admission_date, previous_school)
    values (sid, nm, code, fn, p_dob, p_gender, adm, p_class, roll, ph, em, addr, p_admission_date, prev)
    returning id into new_id;
  exception when unique_violation then
    raise exception 'Could not save: a student with the same admission number or roll number already exists. Please try again.';
  end;
  return jsonb_build_object('id', new_id, 'student_code', code, 'roll_no', roll, 'class_name', cls.name, 'section', cls.section);
end $$;

-- ---------------------------------------------------------------------
-- 6) Registration progress (one call: school + every class with its student count)
-- ---------------------------------------------------------------------
create or replace function public.registration_overview() returns jsonb language plpgsql stable security definer set search_path = public as $$
declare sid uuid := public.current_school_id(); res jsonb;
begin
  if sid is null or not public.is_admin() then raise exception 'Not allowed'; end if;
  select jsonb_build_object(
    'school', (select jsonb_build_object('id', s.id, 'name', s.name, 'school_code', s.school_code, 'username', s.username,
                 'principal_name', s.principal_name, 'email', s.email, 'phone', s.phone, 'address', s.address, 'logo_path', s.logo_path)
               from public.schools s where s.id = sid),
    'classes', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'section', c.section,
                 'class_teacher_name', c.class_teacher_name, 'academic_year', c.academic_year, 'capacity', c.capacity,
                 'students', (select count(*) from public.students st where st.class_id = c.id and st.school_id = sid and st.status = 'active'))
                 order by c.sort_order, c.name, c.section)
               from public.classes c where c.school_id = sid), '[]'::jsonb),
    'students_total', (select count(*) from public.students where school_id = sid)
  ) into res;
  return res;
end $$;

-- ---------------------------------------------------------------------
-- 7) Permissions: logged-in users only (the functions themselves re-check the role)
-- ---------------------------------------------------------------------
revoke all on function public.register_class(text, text, text, text, int) from public, anon;
revoke all on function public.register_student(uuid, text, text, date, text, text, text, text, text, date, text) from public, anon;
revoke all on function public.registration_overview() from public, anon;
grant execute on function public.register_class(text, text, text, text, int) to authenticated;
grant execute on function public.register_student(uuid, text, text, date, text, text, text, text, text, date, text) to authenticated;
grant execute on function public.registration_overview() to authenticated;

-- ---------------------------------------------------------------------
-- 8) Post-migration check (see the Messages tab)
-- ---------------------------------------------------------------------
do $$
declare n_cols int; n_idx int;
begin
  select count(*) into n_cols from information_schema.columns
   where table_schema = 'public' and ((table_name = 'schools' and column_name in ('principal_name', 'username'))
      or (table_name = 'classes' and column_name in ('class_teacher_name', 'academic_year', 'capacity'))
      or (table_name = 'students' and column_name = 'parent_email'));
  select count(*) into n_idx from pg_indexes where schemaname = 'public'
   and indexname in ('schools_username_uq', 'schools_email_uq', 'schools_name_address_uq', 'students_admission_no_uq');
  raise notice 'VERIFY: % of 6 new columns present (must be 6)', n_cols;
  raise notice 'VERIFY: % of 4 duplicate-protection indexes present (must be 4; fewer means old duplicates exist - see NOTICEs above)', n_idx;
end $$;

notify pgrst, 'reload schema';
