-- =====================================================================
-- SMART SCHOOL - Digital Attendance Register (migration 002)
-- Run AFTER 001_smart_school.sql, ek hi dafa, Supabase -> SQL Editor.
-- Purana data aur purani tables safe rehti hain (sirf columns/tables ADD hote hain).
-- Saari attendance ab SERVER FUNCTIONS (RPC) se likhi jati hai: duplicate, date, class aur
-- school ke rules database mein enforce hote hain, frontend par bharosa nahi kiya jata.
-- =====================================================================

-- ---------- Pakistan time (Asia/Karachi) ----------
create or replace function public.today_pk() returns date language sql stable as
$$ select (now() at time zone 'Asia/Karachi')::date $$;

-- ---------- School settings: weekends + attendance deadline ----------
alter table public.schools add column if not exists weekend_days int[] not null default '{0}';      -- 0=Sunday ... 6=Saturday
alter table public.schools add column if not exists attendance_deadline time not null default '10:00';

-- ---------- Students: leaving info + archived status ----------
alter table public.students add column if not exists left_date date;
alter table public.students add column if not exists leaving_reason text;
do $$ declare c text; begin
  for c in select conname from pg_constraint where conrelid = 'public.students'::regclass and contype = 'c' and pg_get_constraintdef(oid) ilike '%status%' loop
    execute format('alter table public.students drop constraint %I', c);
  end loop;
  alter table public.students add constraint students_status_check check (status in ('active','transferred','left','archived'));
end $$;

-- ---------- Attendance sessions (ek class + ek date = ek hi submission) ----------
create table if not exists public.attendance_sessions (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null default public.current_school_id() references public.schools(id) on delete cascade,
  class_id uuid not null,
  date date not null,
  submitted_by uuid default auth.uid(),
  submitted_at timestamptz not null default now(),
  n_total int not null default 0, n_present int not null default 0, n_absent int not null default 0,
  n_late int not null default 0, n_leave int not null default 0,
  correction_count int not null default 0, last_corrected_at timestamptz,
  unique (school_id, class_id, date), unique (id, school_id),
  foreign key (class_id, school_id) references public.classes(id, school_id)
);
create index if not exists attendance_sessions_date on public.attendance_sessions(school_id, date);

-- ---------- Attendance: remarks + session link ----------
alter table public.attendance add column if not exists remarks text;
alter table public.attendance add column if not exists session_id uuid references public.attendance_sessions(id) on delete set null;
alter table public.attendance add column if not exists updated_at timestamptz;
alter table public.attendance add column if not exists updated_by uuid;
create index if not exists attendance_class_date on public.attendance(school_id, class_id, date);

-- Purani (pehle se maujood) attendance ke liye sessions bana dein taake duplicate/edit rules un par bhi lagen
insert into public.attendance_sessions(school_id, class_id, date, submitted_by, submitted_at, n_total, n_present, n_absent, n_late, n_leave)
select school_id, class_id, date, (array_agg(marked_by))[1], min(created_at), count(*),
       count(*) filter (where status = 'present'), count(*) filter (where status = 'absent'),
       count(*) filter (where status = 'late'), count(*) filter (where status = 'leave')
from public.attendance group by school_id, class_id, date
on conflict (school_id, class_id, date) do nothing;
update public.attendance a set session_id = s.id from public.attendance_sessions s
 where a.session_id is null and s.school_id = a.school_id and s.class_id = a.class_id and s.date = a.date;

-- ---------- Correction history (kisi ko direct write ki ijazat nahi) ----------
create table if not exists public.attendance_corrections (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null default public.current_school_id() references public.schools(id) on delete cascade,
  class_id uuid not null, student_id uuid not null, student_name text, date date not null,
  old_status text, new_status text not null, old_remarks text, new_remarks text,
  reason text not null, corrected_by uuid default auth.uid(), corrected_at timestamptz not null default now()
);
create index if not exists attendance_corrections_idx on public.attendance_corrections(school_id, class_id, date);

-- ---------- Holidays / working-day overrides ----------
create table if not exists public.school_holidays (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null default public.current_school_id() references public.schools(id) on delete cascade,
  date date not null, title text not null,
  kind text not null default 'holiday' check (kind in ('holiday','working')),   -- working = weekend par bhi school khula
  created_by uuid default auth.uid(), created_at timestamptz not null default now(),
  unique (school_id, date)
);

-- ---------- New student requests (teacher -> principal approval) ----------
create table if not exists public.student_requests (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null default public.current_school_id() references public.schools(id) on delete cascade,
  class_id uuid not null,
  full_name text not null, father_name text, roll_no text, gender text, dob date, contact text, parent_contact text,
  address text, admission_date date, previous_school text,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  requested_by uuid default auth.uid(), requested_at timestamptz not null default now(),
  reviewed_by uuid, reviewed_at timestamptz, review_note text, student_id uuid,
  foreign key (class_id, school_id) references public.classes(id, school_id) on delete cascade
);
create index if not exists student_requests_idx on public.student_requests(school_id, status);

-- ---------- Permanent deletion log (snapshot) ----------
create table if not exists public.student_deletions (
  id uuid primary key default gen_random_uuid(),
  school_id uuid, student_id uuid, snapshot jsonb, attendance_rows int,
  deleted_by uuid default auth.uid(), deleted_at timestamptz not null default now()
);
create table if not exists public.school_counters (
  school_id uuid not null, name text not null, value int not null default 0, primary key (school_id, name)
);

create or replace function public.students_before_delete() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.student_deletions(school_id, student_id, snapshot, attendance_rows)
  values (old.school_id, old.id, to_jsonb(old), (select count(*) from public.attendance where student_id = old.id));
  return old;
end $$;
drop trigger if exists students_snapshot on public.students;
create trigger students_snapshot before delete on public.students for each row execute function public.students_before_delete();

-- Duplicate roll number: sirf us waqt unique index lagayen jab purana data saaf ho
do $$ begin
  create unique index if not exists students_active_roll_unique on public.students(school_id, class_id, roll_no)
    where status = 'active' and roll_no is not null and roll_no <> '';
exception when unique_violation then
  raise notice 'Purane students mein duplicate roll numbers hain - unique index nahi laga. Pehle duplicates theek karein, phir yeh index dobara banayein.';
end $$;

-- ---------- Audit triggers ----------
do $$ declare t text; begin
  foreach t in array array['attendance','attendance_sessions','student_requests','school_holidays'] loop
    execute format('drop trigger if exists audit_%1$s on public.%1$I', t);
    execute format('create trigger audit_%1$s after insert or update or delete on public.%1$I for each row execute function public.audit_row()', t);
  end loop;
end $$;

-- =====================================================================
-- Helper functions
-- =====================================================================
create or replace function public.att_can_mark(cid uuid) returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from public.classes c where c.id = cid and c.school_id = public.current_school_id())
          and (public.is_admin() or public.teacher_has_class(cid)) $$;

create or replace function public.is_school_day(p_date date) returns boolean language sql stable security definer set search_path = public as $$
  select case
    when exists (select 1 from public.school_holidays h where h.school_id = public.current_school_id() and h.date = p_date and h.kind = 'holiday') then false
    when exists (select 1 from public.school_holidays h where h.school_id = public.current_school_id() and h.date = p_date and h.kind = 'working') then true
    else not coalesce((select extract(dow from p_date)::int = any (s.weekend_days) from public.schools s where s.id = public.current_school_id()), false)
  end $$;

create or replace function public.next_roll_no(p_class uuid) returns text language sql stable security definer set search_path = public as
$$ select (coalesce(max(nullif(regexp_replace(coalesce(roll_no, ''), '\D', '', 'g'), '')::numeric), 0) + 1)::bigint::text
     from public.students where school_id = public.current_school_id() and class_id = p_class and status = 'active' $$;

create or replace function public.gen_student_code(sid uuid) returns text language plpgsql security definer set search_path = public as $$
declare v int; code text;
begin
  loop
    insert into public.school_counters(school_id, name, value)
    values (sid, 'student_code', (select count(*) from public.students where school_id = sid) + 1)
    on conflict (school_id, name) do update set value = public.school_counters.value + 1
    returning value into v;
    code := 'STU-' || to_char(public.today_pk(), 'YYYY') || '-' || lpad(v::text, 4, '0');
    exit when not exists (select 1 from public.students where school_id = sid and student_code = code);
  end loop;
  return code;
end $$;

-- =====================================================================
-- SUBMIT attendance (ek class, ek date, sirf ek dafa)
-- p_rows = [{"student_id": "...", "status": "present|absent|late|leave", "remarks": "..."}]
-- =====================================================================
create or replace function public.attendance_day_detail(p_class uuid, p_date date) returns jsonb language sql stable as $$
  select jsonb_build_object(
    'class_id', p_class, 'date', p_date,
    'session', (select to_jsonb(s) from public.attendance_sessions s where s.class_id = p_class and s.date = p_date),
    'rows', coalesce((
      select jsonb_agg(jsonb_build_object('student_id', a.student_id, 'status', a.status, 'remarks', a.remarks,
               'full_name', st.full_name, 'student_code', st.student_code, 'roll_no', st.roll_no,
               'father_name', st.father_name, 'parent_contact', st.parent_contact, 'contact', st.contact)
             order by nullif(regexp_replace(coalesce(st.roll_no, ''), '\D', '', 'g'), '')::numeric nulls last, st.full_name)
      from public.attendance a join public.students st on st.id = a.student_id and st.school_id = a.school_id
      where a.class_id = p_class and a.date = p_date), '[]'::jsonb))
$$;

create or replace function public.submit_attendance(p_class uuid, p_date date, p_rows jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  sid uuid := public.current_school_id(); uid uuid := auth.uid(); today date := public.today_pk();
  sess uuid; n_in int; n_total int;
begin
  if uid is null or sid is null then raise exception 'Login zaroori hai.'; end if;
  if not public.att_can_mark(p_class) then raise exception 'Aap is class ki attendance submit nahi kar sakte.'; end if;
  if p_date is null or p_date > today then raise exception 'Aane wali date ki attendance nahi lag sakti.'; end if;
  if not public.is_admin() and p_date <> today then raise exception 'Teacher sirf aaj ki attendance submit kar sakta hai. Purani date ke liye Principal se rabta karein.'; end if;
  if not public.is_school_day(p_date) then raise exception '% holiday ya weekend hai. Principal calendar mein isay working day set kare.', p_date; end if;
  if p_rows is null or jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) = 0 then raise exception 'Attendance data nahi mila.'; end if;
  if exists (select 1 from public.attendance_sessions where school_id = sid and class_id = p_class and date = p_date) then
    raise exception 'Is class ki % ki attendance pehle submit ho chuki hai. Tabdeeli ke liye Edit Attendance use karein.', p_date;
  end if;

  select count(*) into n_in from jsonb_to_recordset(p_rows) as x(student_id uuid, status text, remarks text);
  if exists (select 1 from jsonb_to_recordset(p_rows) as x(student_id uuid, status text, remarks text)
             where x.student_id is null or x.status is null or x.status not in ('present','absent','late','leave')) then
    raise exception 'Kisi student ka status ghalat hai.'; end if;
  if (select count(distinct x.student_id) from jsonb_to_recordset(p_rows) as x(student_id uuid, status text, remarks text)) <> n_in then
    raise exception 'Ek student ki attendance do dafa aayi.'; end if;
  if exists (select 1 from jsonb_to_recordset(p_rows) as x(student_id uuid, status text, remarks text)
             where not exists (select 1 from public.students s where s.id = x.student_id and s.school_id = sid and s.class_id = p_class and s.status = 'active')) then
    raise exception 'Kuch students is class ke active students nahi hain.'; end if;
  select count(*) into n_total from public.students where school_id = sid and class_id = p_class and status = 'active';
  if n_total = 0 then raise exception 'Is class mein koi active student nahi.'; end if;
  if n_in <> n_total then raise exception 'Class mein % active students hain lekin % ki attendance mili. Sab students mark karein.', n_total, n_in; end if;

  insert into public.attendance_sessions(school_id, class_id, date, submitted_by, n_total, n_present, n_absent, n_late, n_leave)
  select sid, p_class, p_date, uid, count(*), count(*) filter (where x.status = 'present'), count(*) filter (where x.status = 'absent'),
         count(*) filter (where x.status = 'late'), count(*) filter (where x.status = 'leave')
  from jsonb_to_recordset(p_rows) as x(student_id uuid, status text, remarks text)
  returning id into sess;

  insert into public.attendance(school_id, student_id, class_id, date, status, marked_by, remarks, session_id)
  select sid, x.student_id, p_class, p_date, x.status, uid, nullif(left(trim(coalesce(x.remarks, '')), 300), ''), sess
  from jsonb_to_recordset(p_rows) as x(student_id uuid, status text, remarks text);

  return public.attendance_day_detail(p_class, p_date);
end $$;

-- =====================================================================
-- CORRECT attendance (Edit): wajah zaroori, har tabdeeli log hoti hai
-- Teacher: sirf apni class, sirf aaj. Principal/Admin: koi bhi date.
-- =====================================================================
create or replace function public.correct_attendance(p_class uuid, p_date date, p_changes jsonb, p_reason text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  sid uuid := public.current_school_id(); uid uuid := auth.uid(); today date := public.today_pk();
  sess uuid; x record; o record; n int := 0; nm text; new_rem text; had boolean; o_status text; o_rem text;
begin
  if uid is null or sid is null then raise exception 'Login zaroori hai.'; end if;
  if not public.att_can_mark(p_class) then raise exception 'Aap is class ki attendance edit nahi kar sakte.'; end if;
  if p_date is null or p_date > today then raise exception 'Date ghalat hai.'; end if;
  if not public.is_admin() and p_date <> today then raise exception 'Teacher sirf aaj ki attendance edit kar sakta hai. Purani date ki correction Principal karega.'; end if;
  if length(trim(coalesce(p_reason, ''))) < 3 then raise exception 'Correction ki wajah likhna zaroori hai.'; end if;
  if p_changes is null or jsonb_typeof(p_changes) <> 'array' then raise exception 'Tabdeeli ka data nahi mila.'; end if;
  select id into sess from public.attendance_sessions where school_id = sid and class_id = p_class and date = p_date for update;
  if sess is null then raise exception 'Is date ki attendance abhi submit nahi hui.'; end if;

  for x in select * from jsonb_to_recordset(p_changes) as t(student_id uuid, status text, remarks text) loop
    if x.status is null or x.status not in ('present','absent','late','leave') then raise exception 'Status ghalat hai.'; end if;
    if not (exists (select 1 from public.attendance a where a.student_id = x.student_id and a.class_id = p_class and a.date = p_date and a.school_id = sid)
         or exists (select 1 from public.students s where s.id = x.student_id and s.school_id = sid and s.class_id = p_class and s.status = 'active')) then
      raise exception 'Student is class ka nahi hai.'; end if;
    new_rem := nullif(left(trim(coalesce(x.remarks, '')), 300), '');
    select * into o from public.attendance where student_id = x.student_id and date = p_date and school_id = sid;
    had := found; o_status := null; o_rem := null;
    if had then o_status := o.status; o_rem := o.remarks; end if;
    if had and o_status = x.status and coalesce(o_rem, '') = coalesce(new_rem, '') then continue; end if;
    if had then
      update public.attendance set status = x.status, remarks = new_rem, updated_at = now(), updated_by = uid where id = o.id;
    else
      insert into public.attendance(school_id, student_id, class_id, date, status, marked_by, remarks, session_id)
      values (sid, x.student_id, p_class, p_date, x.status, uid, new_rem, sess);
    end if;
    select full_name into nm from public.students where id = x.student_id;
    insert into public.attendance_corrections(school_id, class_id, student_id, student_name, date, old_status, new_status, old_remarks, new_remarks, reason)
    values (sid, p_class, x.student_id, nm, p_date, o_status, x.status, o_rem, new_rem, trim(p_reason));
    n := n + 1;
  end loop;
  if n = 0 then raise exception 'Koi tabdeeli nahi mili.'; end if;

  update public.attendance_sessions s set
    n_total = (select count(*) from public.attendance a where a.school_id = sid and a.class_id = p_class and a.date = p_date),
    n_present = (select count(*) from public.attendance a where a.school_id = sid and a.class_id = p_class and a.date = p_date and a.status = 'present'),
    n_absent = (select count(*) from public.attendance a where a.school_id = sid and a.class_id = p_class and a.date = p_date and a.status = 'absent'),
    n_late = (select count(*) from public.attendance a where a.school_id = sid and a.class_id = p_class and a.date = p_date and a.status = 'late'),
    n_leave = (select count(*) from public.attendance a where a.school_id = sid and a.class_id = p_class and a.date = p_date and a.status = 'leave'),
    correction_count = s.correction_count + n, last_corrected_at = now()
  where s.id = sess;
  return public.attendance_day_detail(p_class, p_date);
end $$;

-- =====================================================================
-- READ functions (SECURITY INVOKER: RLS khud class/school filter karti hai)
-- =====================================================================
create or replace function public.attendance_day_summary(p_date date) returns jsonb language sql stable as $$
  select jsonb_build_object(
    'date', p_date, 'school_day', public.is_school_day(p_date),
    'deadline', (select s.attendance_deadline::text from public.schools s where s.id = public.current_school_id()),
    'classes', coalesce((
      select jsonb_agg(jsonb_build_object(
        'class_id', c.id, 'name', c.name, 'section', c.section,
        'active_students', (select count(*) from public.students st where st.class_id = c.id and st.status = 'active'),
        'submitted', ses.id is not null, 'submitted_at', ses.submitted_at,
        'present', coalesce(ses.n_present, 0), 'absent', coalesce(ses.n_absent, 0), 'late', coalesce(ses.n_late, 0),
        'leave', coalesce(ses.n_leave, 0), 'total', coalesce(ses.n_total, 0), 'corrections', coalesce(ses.correction_count, 0),
        'teachers', (select string_agg(p.full_name, ', ') from public.teacher_classes tc join public.profiles p on p.id = tc.teacher_user_id where tc.class_id = c.id)
      ) order by c.sort_order, c.name, c.section)
      from public.classes c
      left join public.attendance_sessions ses on ses.class_id = c.id and ses.date = p_date
      where public.is_office() or public.teacher_has_class(c.id)), '[]'::jsonb))
$$;

create or replace function public.attendance_register(p_class uuid, p_month date) returns jsonb language plpgsql stable as $$
declare m0 date := date_trunc('month', p_month)::date; m1 date := (date_trunc('month', p_month) + interval '1 month')::date; res jsonb;
begin
  select jsonb_build_object(
    'month', to_char(m0, 'YYYY-MM'),
    'working_days', (select count(*) from public.attendance_sessions s where s.class_id = p_class and s.date >= m0 and s.date < m1),
    'days', (select coalesce(jsonb_agg(jsonb_build_object(
        'date', d::date, 'dow', extract(dow from d)::int, 'school_day', public.is_school_day(d::date),
        'holiday', (select h.title from public.school_holidays h where h.school_id = public.current_school_id() and h.date = d::date and h.kind = 'holiday'),
        'submitted', exists (select 1 from public.attendance_sessions s where s.class_id = p_class and s.date = d::date)) order by d), '[]'::jsonb)
      from generate_series(m0::timestamp, (m1 - 1)::timestamp, interval '1 day') d),
    'students', (select coalesce(jsonb_agg((to_jsonb(q) - 'roll_sort') order by q.roll_sort nulls last, q.full_name), '[]'::jsonb) from (
      select st.id, st.full_name, st.student_code, st.roll_no, st.father_name, st.status,
             nullif(regexp_replace(coalesce(st.roll_no, ''), '\D', '', 'g'), '')::numeric as roll_sort,
             coalesce((select jsonb_object_agg(a.date::text, a.status) from public.attendance a where a.student_id = st.id and a.class_id = p_class and a.date >= m0 and a.date < m1), '{}'::jsonb) as cells
      from public.students st
      where st.id in (select a.student_id from public.attendance a where a.class_id = p_class and a.date >= m0 and a.date < m1)
         or (st.class_id = p_class and st.status = 'active')) q)
  ) into res;
  return res;
end $$;

create or replace function public.attendance_range_summary(p_from date, p_to date, p_class uuid default null) returns jsonb language sql stable as $$
  select coalesce(jsonb_agg(to_jsonb(q) - 'roll_sort' - 'class_sort' order by q.class_sort, q.class_name, q.roll_sort nulls last, q.full_name), '[]'::jsonb) from (
    select st.id as student_id, st.full_name, st.student_code, st.roll_no, st.father_name, st.parent_contact, st.status as student_status,
           a.class_id, c.name || case when c.section <> '' then ' ' || c.section else '' end as class_name, c.sort_order as class_sort,
           nullif(regexp_replace(coalesce(st.roll_no, ''), '\D', '', 'g'), '')::numeric as roll_sort,
           count(*) filter (where a.status = 'present') as present, count(*) filter (where a.status = 'absent') as absent,
           count(*) filter (where a.status = 'late') as late, count(*) filter (where a.status = 'leave') as leave, count(*) as total
    from public.attendance a
    join public.students st on st.id = a.student_id and st.school_id = a.school_id
    join public.classes c on c.id = a.class_id and c.school_id = a.school_id
    where a.date between p_from and p_to and (p_class is null or a.class_id = p_class)
    group by st.id, a.class_id, c.id
  ) q
$$;

create or replace function public.attendance_trend(p_from date, p_to date) returns jsonb language sql stable as $$
  select coalesce(jsonb_agg(jsonb_build_object('date', q.date, 'total', q.t, 'present', q.p, 'absent', q.a, 'late', q.l, 'leave', q.v, 'classes', q.c) order by q.date), '[]'::jsonb)
  from (select s.date, sum(s.n_total) t, sum(s.n_present) p, sum(s.n_absent) a, sum(s.n_late) l, sum(s.n_leave) v, count(*) c
        from public.attendance_sessions s where s.date between p_from and p_to group by s.date) q
$$;

create or replace function public.attendance_streaks(p_min int default 3) returns jsonb language sql stable as $$
  select coalesce(jsonb_agg(jsonb_build_object('student_id', q.student_id, 'full_name', st.full_name, 'roll_no', st.roll_no, 'student_code', st.student_code,
           'parent_contact', st.parent_contact, 'class_id', q.class_id, 'streak', q.streak, 'last_date', q.last_date) order by q.streak desc), '[]'::jsonb)
  from (
    select r.student_id, (array_agg(r.class_id order by r.rn))[1] as class_id,
           coalesce(min(r.rn) filter (where r.status <> 'absent'), count(*) + 1) - 1 as streak, max(r.date) as last_date
    from (select a.student_id, a.class_id, a.date, a.status, row_number() over (partition by a.student_id order by a.date desc) rn
          from public.attendance a where a.date >= public.today_pk() - 30) r
    group by r.student_id
  ) q join public.students st on st.id = q.student_id and st.status = 'active'
  where q.streak >= p_min and q.last_date >= public.today_pk() - 4
$$;

create or replace function public.attendance_calendar(p_from date, p_to date) returns jsonb language sql stable as $$
  select coalesce(jsonb_agg(jsonb_build_object('date', d::date, 'dow', extract(dow from d)::int, 'school_day', public.is_school_day(d::date),
           'holiday', (select h.title from public.school_holidays h where h.school_id = public.current_school_id() and h.date = d::date),
           'kind', (select h.kind from public.school_holidays h where h.school_id = public.current_school_id() and h.date = d::date)) order by d), '[]'::jsonb)
  from generate_series(p_from::timestamp, p_to::timestamp, interval '1 day') d
  where p_to - p_from <= 400
$$;

-- =====================================================================
-- Settings (Principal / Admin)
-- =====================================================================
create or replace function public.set_attendance_settings(p_weekend int[], p_deadline time) returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Sirf Principal/Admin settings badal sakta hai.'; end if;
  if exists (select 1 from unnest(coalesce(p_weekend, '{}'::int[])) w where w < 0 or w > 6) then raise exception 'Weekend din ghalat hai.'; end if;
  update public.schools set weekend_days = coalesce(p_weekend, '{}'::int[]), attendance_deadline = coalesce(p_deadline, '10:00'::time) where id = public.current_school_id();
end $$;

-- =====================================================================
-- Student management RPCs
-- =====================================================================
create or replace function public.add_student(p_class uuid, p_full_name text, p_father_name text, p_roll_no text, p_gender text, p_dob date,
  p_contact text, p_parent_contact text, p_address text, p_admission_date date, p_previous_school text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare sid uuid := public.current_school_id(); nm text := trim(coalesce(p_full_name, '')); fn text := trim(coalesce(p_father_name, '')); roll text := nullif(trim(coalesce(p_roll_no, '')), ''); code text; new_id uuid;
begin
  if sid is null or not public.is_admin() then raise exception 'Sirf Principal/Admin student add kar sakta hai.'; end if;
  if not exists (select 1 from public.classes where id = p_class and school_id = sid) then raise exception 'Class nahi mili.'; end if;
  if nm = '' then raise exception 'Student ka naam zaroori hai.'; end if;
  if p_gender is not null and p_gender not in ('Male','Female','Other') then raise exception 'Gender ghalat hai.'; end if;
  if exists (select 1 from public.students where school_id = sid and class_id = p_class and status = 'active'
             and lower(trim(full_name)) = lower(nm) and lower(trim(coalesce(father_name, ''))) = lower(fn)) then
    raise exception 'Yeh student (naam + walid ka naam) is class mein pehle se maujood hai.'; end if;
  if roll is null then roll := public.next_roll_no(p_class);
  elsif exists (select 1 from public.students where school_id = sid and class_id = p_class and status = 'active' and roll_no = roll) then
    raise exception 'Roll number % is class mein pehle se kisi aur student ka hai.', roll; end if;
  code := public.gen_student_code(sid);
  insert into public.students(school_id, full_name, student_code, father_name, gender, dob, class_id, roll_no, contact, parent_contact, address, admission_date, previous_school)
  values (sid, nm, code, nullif(fn, ''), p_gender, p_dob, p_class, roll, nullif(trim(coalesce(p_contact, '')), ''), nullif(trim(coalesce(p_parent_contact, '')), ''),
          nullif(trim(coalesce(p_address, '')), ''), coalesce(p_admission_date, public.today_pk()), nullif(trim(coalesce(p_previous_school, '')), ''))
  returning id into new_id;
  return jsonb_build_object('id', new_id, 'student_code', code, 'roll_no', roll);
end $$;

create or replace function public.request_student(p_class uuid, p_full_name text, p_father_name text, p_roll_no text, p_gender text, p_dob date,
  p_contact text, p_parent_contact text, p_address text, p_admission_date date, p_previous_school text) returns uuid
language plpgsql security definer set search_path = public as $$
declare sid uuid := public.current_school_id(); nm text := trim(coalesce(p_full_name, '')); fn text := trim(coalesce(p_father_name, '')); rid uuid;
begin
  if sid is null or not public.att_can_mark(p_class) then raise exception 'Aap sirf apni class mein student add karne ki request kar sakte hain.'; end if;
  if nm = '' then raise exception 'Student ka naam zaroori hai.'; end if;
  if p_gender is not null and p_gender not in ('Male','Female','Other') then raise exception 'Gender ghalat hai.'; end if;
  if exists (select 1 from public.students where school_id = sid and class_id = p_class and status = 'active'
             and lower(trim(full_name)) = lower(nm) and lower(trim(coalesce(father_name, ''))) = lower(fn)) then
    raise exception 'Yeh student is class mein pehle se maujood hai.'; end if;
  if exists (select 1 from public.student_requests where school_id = sid and class_id = p_class and status = 'pending'
             and lower(trim(full_name)) = lower(nm) and lower(trim(coalesce(father_name, ''))) = lower(fn)) then
    raise exception 'Is student ki request pehle se pending hai.'; end if;
  insert into public.student_requests(school_id, class_id, full_name, father_name, roll_no, gender, dob, contact, parent_contact, address, admission_date, previous_school)
  values (sid, p_class, nm, nullif(fn, ''), nullif(trim(coalesce(p_roll_no, '')), ''), p_gender, p_dob, nullif(trim(coalesce(p_contact, '')), ''),
          nullif(trim(coalesce(p_parent_contact, '')), ''), nullif(trim(coalesce(p_address, '')), ''), p_admission_date, nullif(trim(coalesce(p_previous_school, '')), ''))
  returning id into rid;
  return rid;
end $$;

create or replace function public.review_student_request(p_id uuid, p_approve boolean, p_note text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare sid uuid := public.current_school_id(); r public.student_requests; roll text; code text; new_id uuid;
begin
  if sid is null or not public.is_admin() then raise exception 'Sirf Principal/Admin request review kar sakta hai.'; end if;
  select * into r from public.student_requests where id = p_id and school_id = sid for update;
  if not found then raise exception 'Request nahi mili.'; end if;
  if r.status <> 'pending' then raise exception 'Yeh request pehle hi review ho chuki hai.'; end if;
  if not p_approve then
    update public.student_requests set status = 'rejected', reviewed_by = auth.uid(), reviewed_at = now(), review_note = nullif(trim(coalesce(p_note, '')), '') where id = p_id;
    return jsonb_build_object('status', 'rejected');
  end if;
  if exists (select 1 from public.students where school_id = sid and class_id = r.class_id and status = 'active'
             and lower(trim(full_name)) = lower(trim(r.full_name)) and lower(trim(coalesce(father_name, ''))) = lower(trim(coalesce(r.father_name, '')))) then
    raise exception 'Yeh student is class mein pehle se maujood hai. Request reject karein.'; end if;
  roll := r.roll_no;
  if roll is null or exists (select 1 from public.students where school_id = sid and class_id = r.class_id and status = 'active' and roll_no = roll) then roll := public.next_roll_no(r.class_id); end if;
  code := public.gen_student_code(sid);
  insert into public.students(school_id, full_name, student_code, father_name, gender, dob, class_id, roll_no, contact, parent_contact, address, admission_date, previous_school)
  values (sid, r.full_name, code, r.father_name, r.gender, r.dob, r.class_id, roll, r.contact, r.parent_contact, r.address, coalesce(r.admission_date, public.today_pk()), r.previous_school)
  returning id into new_id;
  update public.student_requests set status = 'approved', reviewed_by = auth.uid(), reviewed_at = now(), review_note = nullif(trim(coalesce(p_note, '')), ''), student_id = new_id where id = p_id;
  return jsonb_build_object('status', 'approved', 'student_id', new_id, 'student_code', code, 'roll_no', roll);
end $$;

-- Teacher apni class ke student ki limited details badal sakta hai
create or replace function public.update_student_details(p_student uuid, p_father_name text, p_roll_no text, p_contact text, p_parent_contact text, p_address text) returns void
language plpgsql security definer set search_path = public as $$
declare sid uuid := public.current_school_id(); s public.students; roll text := nullif(trim(coalesce(p_roll_no, '')), '');
begin
  select * into s from public.students where id = p_student and school_id = sid;
  if not found then raise exception 'Student nahi mila.'; end if;
  if not (public.is_admin() or public.teacher_has_class(s.class_id)) then raise exception 'Aap is student ka record nahi badal sakte.'; end if;
  if roll is not null and s.status = 'active' and exists (select 1 from public.students where school_id = sid and class_id = s.class_id and status = 'active' and roll_no = roll and id <> s.id) then
    raise exception 'Roll number % pehle se kisi aur student ka hai.', roll; end if;
  update public.students set father_name = nullif(trim(coalesce(p_father_name, '')), ''), roll_no = roll,
    contact = nullif(trim(coalesce(p_contact, '')), ''), parent_contact = nullif(trim(coalesce(p_parent_contact, '')), ''), address = nullif(trim(coalesce(p_address, '')), '')
  where id = p_student;
end $$;

-- Left / Transferred / Archived / Re-activate (purani attendance history safe rehti hai)
create or replace function public.set_student_status(p_student uuid, p_status text, p_reason text, p_date date) returns void
language plpgsql security definer set search_path = public as $$
declare sid uuid := public.current_school_id(); s public.students;
begin
  if sid is null or not public.is_admin() then raise exception 'Sirf Principal/Admin student ka status badal sakta hai.'; end if;
  if p_status not in ('active','left','transferred','archived') then raise exception 'Status ghalat hai.'; end if;
  select * into s from public.students where id = p_student and school_id = sid;
  if not found then raise exception 'Student nahi mila.'; end if;
  if p_status = 'active' and s.roll_no is not null and s.roll_no <> '' and exists (select 1 from public.students where school_id = sid and class_id = s.class_id and status = 'active' and roll_no = s.roll_no and id <> s.id) then
    raise exception 'Roll number % ab kisi aur active student ke paas hai. Pehle roll number badlein.', s.roll_no; end if;
  update public.students set status = p_status,
    left_date = case when p_status = 'active' then null else coalesce(p_date, public.today_pk()) end,
    leaving_reason = case when p_status = 'active' then null else nullif(trim(coalesce(p_reason, '')), '') end
  where id = p_student;
end $$;

-- Permanent delete: sirf Principal / School Owner, confirmation = student ka ID likhna
create or replace function public.delete_student_permanently(p_student uuid, p_confirm text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare sid uuid := public.current_school_id(); s public.students; n int;
begin
  if sid is null or public.current_role_name() not in ('school_owner','principal') then raise exception 'Permanent deletion sirf Principal kar sakta hai.'; end if;
  select * into s from public.students where id = p_student and school_id = sid;
  if not found then raise exception 'Student nahi mila.'; end if;
  if lower(trim(coalesce(p_confirm, ''))) <> lower(s.student_code) then raise exception 'Confirmation ghalat hai. Student ID bilkul sahi likhein.'; end if;
  select count(*) into n from public.attendance where student_id = p_student;
  delete from public.students where id = p_student;
  return jsonb_build_object('deleted', true, 'attendance_rows_removed', n);
end $$;

-- =====================================================================
-- Row Level Security + privileges
-- =====================================================================
alter table public.attendance_sessions enable row level security;
alter table public.attendance_corrections enable row level security;
alter table public.school_holidays enable row level security;
alter table public.student_requests enable row level security;
alter table public.student_deletions enable row level security;
alter table public.school_counters enable row level security;

drop policy if exists attendance_sessions_read on public.attendance_sessions;
create policy attendance_sessions_read on public.attendance_sessions for select to authenticated
  using (school_id = public.current_school_id() and (public.is_office() or public.teacher_has_class(class_id)));
drop policy if exists attendance_corrections_read on public.attendance_corrections;
create policy attendance_corrections_read on public.attendance_corrections for select to authenticated
  using (school_id = public.current_school_id() and (public.is_admin() or public.teacher_has_class(class_id)));
drop policy if exists school_holidays_read on public.school_holidays;
create policy school_holidays_read on public.school_holidays for select to authenticated using (school_id = public.current_school_id());
drop policy if exists school_holidays_ins on public.school_holidays;
create policy school_holidays_ins on public.school_holidays for insert to authenticated with check (school_id = public.current_school_id() and public.is_admin());
drop policy if exists school_holidays_upd on public.school_holidays;
create policy school_holidays_upd on public.school_holidays for update to authenticated using (school_id = public.current_school_id() and public.is_admin()) with check (school_id = public.current_school_id() and public.is_admin());
drop policy if exists school_holidays_del on public.school_holidays;
create policy school_holidays_del on public.school_holidays for delete to authenticated using (school_id = public.current_school_id() and public.is_admin());
drop policy if exists student_requests_read on public.student_requests;
create policy student_requests_read on public.student_requests for select to authenticated
  using (school_id = public.current_school_id() and (public.is_admin() or requested_by = auth.uid() or public.teacher_has_class(class_id)));
drop policy if exists student_deletions_read on public.student_deletions;
create policy student_deletions_read on public.student_deletions for select to authenticated using (school_id = public.current_school_id() and public.is_admin());

-- Attendance sirf RPC se likhi jaye: direct insert/update/delete band (frontend bypass mumkin nahi)
revoke insert, update, delete on public.attendance from authenticated;
revoke insert, update, delete on public.attendance_sessions from authenticated;
revoke insert, update, delete on public.attendance_corrections from authenticated;
revoke insert, update, delete on public.student_requests from authenticated;
revoke all on public.student_deletions from authenticated; grant select on public.student_deletions to authenticated;
revoke all on public.school_counters from authenticated;
revoke all on public.attendance_sessions, public.attendance_corrections, public.school_holidays, public.student_requests, public.student_deletions, public.school_counters from anon;

-- Student permanent delete ab sirf Principal / School Owner (Administrator nahi)
drop policy if exists students_del on public.students;
create policy students_del on public.students for delete to authenticated
  using (school_id = public.current_school_id() and public.current_role_name() in ('school_owner','principal'));

-- RPC permissions: anon band, sirf logged-in users
do $$ declare f text; begin
  foreach f in array array[
    'submit_attendance(uuid,date,jsonb)', 'correct_attendance(uuid,date,jsonb,text)', 'attendance_day_detail(uuid,date)',
    'attendance_day_summary(date)', 'attendance_register(uuid,date)', 'attendance_range_summary(date,date,uuid)',
    'attendance_trend(date,date)', 'attendance_streaks(int)', 'attendance_calendar(date,date)',
    'set_attendance_settings(int[],time)', 'add_student(uuid,text,text,text,text,date,text,text,text,date,text)',
    'request_student(uuid,text,text,text,text,date,text,text,text,date,text)', 'review_student_request(uuid,boolean,text)',
    'update_student_details(uuid,text,text,text,text,text)', 'set_student_status(uuid,text,text,date)', 'delete_student_permanently(uuid,text)',
    'next_roll_no(uuid)', 'att_can_mark(uuid)'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
  execute 'revoke execute on function public.gen_student_code(uuid) from public, anon, authenticated';
end $$;

-- PostgREST ko naye functions/tables ki khabar do
notify pgrst, 'reload schema';
