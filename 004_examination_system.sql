-- =====================================================================
-- SMART SCHOOL v7 - Examination Management + School Logo
-- Supabase -> SQL Editor mein ek dafa chalayein (001, 002, 003 ke BAAD).
-- Dobara chalane se koi nuqsan nahi (idempotent). Purana data delete/badla nahi jata.
--
-- Kya banta hai
--   * exams table mein naye columns (year, subject, time, room, syllabus, papers ...)
--   * exam_schedule  : Date Sheet (har exam ki subject-wise date/time)
--   * question_papers: Question Paper Library + archive
--   * results: pass/fail ab exam ke passing marks se (pehle sirf 33%)
--   * RLS: har school aur har class ka exam data alag; student/parent sirf apni class ka
--           *published* exam aur *published* result dekh sakte hain
--   * Storage: question papers sirf admin / us class ka assigned teacher; school logos ke liye public bucket
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1) exams: naye columns (purana data jas ka tas). start_date = "Examination Date".
--    Jo exams pehle se mojood hain unhein published rakha jata hai taake students ko pehle jaisa nazar aata rahe.
-- ---------------------------------------------------------------------
do $$
begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'exams' and column_name = 'is_published') then
    alter table public.exams
      add column academic_year text,
      add column subject_id uuid,
      add column end_date date,
      add column start_time time,
      add column end_time time,
      add column passing_marks int,
      add column duration_minutes int,
      add column room text,
      add column examiner_name text,
      add column syllabus text,
      add column instructions text,
      add column notes text,
      add column question_paper_path text,
      add column date_sheet_path text,
      add column is_published boolean not null default false,
      add column results_published boolean not null default false,
      add column shared_at timestamptz,
      add column created_by uuid default auth.uid(),
      add column updated_at timestamptz not null default now();
    update public.exams set is_published = true, results_published = true;
  end if;
end $$;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'exams_subject_fk') then
    alter table public.exams add constraint exams_subject_fk
      foreign key (subject_id, school_id) references public.subjects(id, school_id) on delete set null (subject_id);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'exams_values_chk') then
    -- NOT VALID: purani rows ko nahi parkha jata, nayi/badli hui rows par lagu.
    alter table public.exams add constraint exams_values_chk check (
      total_marks > 0
      and (passing_marks is null or (passing_marks >= 0 and passing_marks <= total_marks))
      and (duration_minutes is null or duration_minutes > 0)
      and (end_time is null or start_time is null or end_time > start_time)
      and (end_date is null or start_date is null or end_date >= start_date)
    ) not valid;
  end if;
end $$;

create index if not exists exams_school_class_date on public.exams (school_id, class_id, start_date);
create index if not exists exams_school_year on public.exams (school_id, academic_year);

create or replace function public.exams_guard() returns trigger language plpgsql security definer set search_path = public as $$
declare sc uuid;
begin
  if new.subject_id is not null then
    select class_id into sc from public.subjects where id = new.subject_id and school_id = new.school_id;
    if not found then raise exception 'Subject aap ke school mein nahi mila'; end if;
    if sc is not null and sc <> new.class_id then raise exception 'Yeh subject is class ka nahi hai'; end if;
  end if;
  if tg_op = 'UPDATE' and new.class_id <> old.class_id
     and exists (select 1 from public.results r where r.exam_id = new.id and r.school_id = new.school_id) then
    raise exception 'Is exam ke results ban chuke hain, class nahi badli ja sakti';
  end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists exams_guard_t on public.exams;
create trigger exams_guard_t before insert or update on public.exams for each row execute function public.exams_guard();

-- ---------------------------------------------------------------------
-- 2) Date Sheet (exam_schedule)
-- ---------------------------------------------------------------------
create table if not exists public.exam_schedule (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null default public.current_school_id() references public.schools(id) on delete cascade,
  exam_id uuid not null,
  class_id uuid not null,
  subject_id uuid not null,
  exam_date date not null,
  start_time time, end_time time,
  room text, invigilator text, notes text,
  created_at timestamptz not null default now(),
  unique (exam_id, subject_id),
  check (end_time is null or start_time is null or end_time > start_time),
  foreign key (exam_id, school_id) references public.exams(id, school_id) on delete cascade,
  foreign key (class_id, school_id) references public.classes(id, school_id) on delete cascade,
  foreign key (subject_id, school_id) references public.subjects(id, school_id) on delete cascade
);
create index if not exists exam_schedule_lookup on public.exam_schedule (school_id, class_id, exam_date);

create or replace function public.exam_schedule_guard() returns trigger language plpgsql security definer set search_path = public as $$
declare ecid uuid; scid uuid;
begin
  select class_id into ecid from public.exams where id = new.exam_id and school_id = new.school_id;
  if ecid is null then raise exception 'Exam aap ke school mein nahi mila'; end if;
  new.class_id := ecid;                       -- class hamesha exam se, client ki di hui class par bharosa nahi
  select class_id into scid from public.subjects where id = new.subject_id and school_id = new.school_id;
  if not found then raise exception 'Subject aap ke school mein nahi mila'; end if;
  if scid is not null and scid <> ecid then raise exception 'Yeh subject is class ka nahi hai'; end if;
  return new;
end $$;
drop trigger if exists exam_schedule_guard_t on public.exam_schedule;
create trigger exam_schedule_guard_t before insert or update on public.exam_schedule for each row execute function public.exam_schedule_guard();

-- ---------------------------------------------------------------------
-- 3) Question Paper Library
-- ---------------------------------------------------------------------
create table if not exists public.question_papers (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null default public.current_school_id() references public.schools(id) on delete cascade,
  class_id uuid not null,
  subject_id uuid,
  exam_id uuid,
  title text not null,
  exam_type text, academic_year text,
  file_path text not null, file_name text, mime_type text, file_size int,
  is_archived boolean not null default false,
  source text not null default 'library' check (source in ('library', 'exam')),
  uploaded_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (class_id, school_id) references public.classes(id, school_id) on delete cascade,
  foreign key (subject_id, school_id) references public.subjects(id, school_id) on delete set null (subject_id),
  foreign key (exam_id, school_id) references public.exams(id, school_id) on delete set null (exam_id)
);
create index if not exists question_papers_lookup on public.question_papers (school_id, class_id, academic_year);

create or replace function public.question_papers_guard() returns trigger language plpgsql security definer set search_path = public as $$
declare scid uuid;
begin
  -- file ka raasta usi school aur usi class ke folder mein hona chahiye (doosre school/class ki file link nahi ho sakti)
  if split_part(new.file_path, '/', 1) <> new.school_id::text or split_part(new.file_path, '/', 2) <> 'exams'
     or split_part(new.file_path, '/', 3) <> new.class_id::text then
    raise exception 'File ka raasta is school/class ka nahi hai';
  end if;
  if new.subject_id is not null then
    select class_id into scid from public.subjects where id = new.subject_id and school_id = new.school_id;
    if scid is not null and scid <> new.class_id then raise exception 'Yeh subject is class ka nahi hai'; end if;
  end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists question_papers_guard_t on public.question_papers;
create trigger question_papers_guard_t before insert or update on public.question_papers for each row execute function public.question_papers_guard();

-- ---------------------------------------------------------------------
-- 4) Helper functions (RLS ke liye)
-- ---------------------------------------------------------------------
-- Exam record kaun dekh sakta hai: office/admin, us class ka assigned teacher, aur us class ke student/parent (sirf published).
create or replace function public.can_read_exam_class(cid uuid, shared boolean) returns boolean language sql stable security definer set search_path = public as $$
  select public.is_office() or public.teacher_has_class(cid)
    or (coalesce(shared, false) and exists (
          select 1 from public.students s
          where s.school_id = public.current_school_id() and s.class_id = cid
            and (s.parent_user_id = auth.uid() or s.user_id = auth.uid())))
$$;
create or replace function public.exam_visible(eid uuid) returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select public.can_read_exam_class(e.class_id, e.is_published or e.results_published)
                   from public.exams e where e.id = eid and e.school_id = public.current_school_id()), false)
$$;
create or replace function public.exam_results_visible(eid uuid) returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select e.results_published from public.exams e where e.id = eid and e.school_id = public.current_school_id()), false)
$$;
create or replace function public.current_school_code() returns text language sql stable security definer set search_path = public as $$
  select s.school_code from public.schools s where s.id = public.current_school_id()
$$;
-- Storage: <school_id>/exams/<class_id>/... sirf admin ya us class ka teacher
create or replace function public.exam_file_access(p_name text) returns boolean language plpgsql stable security definer set search_path = public as $$
declare parts text[] := storage.foldername(p_name);
begin
  if parts[1] is distinct from public.current_school_id()::text or parts[2] is distinct from 'exams' then return false; end if;
  if public.is_admin() then return true; end if;
  if public.current_role_name() = 'teacher' and parts[3] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return public.teacher_has_class(parts[3]::uuid);
  end if;
  return false;
end $$;

-- ---------------------------------------------------------------------
-- 5) Results: pass/fail ab exam ke passing marks se
--    (passing marks na ho to purana 33% qaida). Result sirf usi class ke exam mein dakhil ho sakta hai.
-- ---------------------------------------------------------------------
do $$
begin
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'results' and column_name = 'result' and is_generated = 'ALWAYS') then
    alter table public.results drop column result;
    alter table public.results add column result text;
  end if;
end $$;

create or replace function public.results_compute() returns trigger language plpgsql security definer set search_path = public as $$
declare e record; need numeric;
begin
  select class_id, total_marks, passing_marks into e from public.exams where id = new.exam_id and school_id = new.school_id;
  if not found then raise exception 'Exam aap ke school mein nahi mila'; end if;
  if e.class_id <> new.class_id then
    if tg_op = 'INSERT' then
      raise exception 'Yeh student is exam ki class ka nahi hai';
    elsif new.exam_id is distinct from old.exam_id or new.student_id is distinct from old.student_id then
      raise exception 'Yeh student is exam ki class ka nahi hai';
    end if;
  end if;
  if e.passing_marks is not null and e.total_marks > 0 then
    need := e.passing_marks * new.total_marks / e.total_marks;       -- agar subject ke total marks alag hon to barabar scale
  else
    need := new.total_marks * 0.33;
  end if;
  new.result := case when new.obtained_marks >= need then 'Pass' else 'Fail' end;
  return new;
end $$;
drop trigger if exists results_compute_t on public.results;
create trigger results_compute_t before insert or update on public.results for each row execute function public.results_compute();

-- purani rows ka result naye qaide se dobara bhar do (audit log mein shor na ho is liye trigger kuch der band)
alter table public.results disable trigger user;
update public.results r set result = case
  when e.passing_marks is not null and e.total_marks > 0 then (case when r.obtained_marks >= e.passing_marks * r.total_marks / e.total_marks then 'Pass' else 'Fail' end)
  else (case when r.obtained_marks >= r.total_marks * 0.33 then 'Pass' else 'Fail' end) end
from public.exams e where e.id = r.exam_id and e.school_id = r.school_id and r.result is null;
alter table public.results enable trigger user;

-- ---------------------------------------------------------------------
-- 6) Row Level Security
-- ---------------------------------------------------------------------
alter table public.exam_schedule enable row level security;
alter table public.question_papers enable row level security;

-- exams: pehle har member sab exams dekh sakta tha; ab class-wise
drop policy if exists exams_read on public.exams;
create policy exams_read on public.exams for select to authenticated
  using (school_id = public.current_school_id() and public.can_read_exam_class(class_id, is_published or results_published));

drop policy if exists exam_schedule_read on public.exam_schedule;
drop policy if exists exam_schedule_ins on public.exam_schedule;
drop policy if exists exam_schedule_upd on public.exam_schedule;
drop policy if exists exam_schedule_del on public.exam_schedule;
create policy exam_schedule_read on public.exam_schedule for select to authenticated
  using (school_id = public.current_school_id() and public.exam_visible(exam_id));
create policy exam_schedule_ins on public.exam_schedule for insert to authenticated
  with check (school_id = public.current_school_id() and public.is_admin());
create policy exam_schedule_upd on public.exam_schedule for update to authenticated
  using (school_id = public.current_school_id() and public.is_admin()) with check (school_id = public.current_school_id() and public.is_admin());
create policy exam_schedule_del on public.exam_schedule for delete to authenticated
  using (school_id = public.current_school_id() and public.is_admin());

drop policy if exists question_papers_read on public.question_papers;
drop policy if exists question_papers_ins on public.question_papers;
drop policy if exists question_papers_upd on public.question_papers;
drop policy if exists question_papers_del on public.question_papers;
create policy question_papers_read on public.question_papers for select to authenticated
  using (school_id = public.current_school_id() and (public.is_admin() or public.teacher_has_class(class_id)));
create policy question_papers_ins on public.question_papers for insert to authenticated
  with check (school_id = public.current_school_id() and (public.is_admin() or public.teacher_has_class(class_id)));
create policy question_papers_upd on public.question_papers for update to authenticated
  using (school_id = public.current_school_id() and (public.is_admin() or public.teacher_has_class(class_id)))
  with check (school_id = public.current_school_id() and (public.is_admin() or public.teacher_has_class(class_id)));
create policy question_papers_del on public.question_papers for delete to authenticated
  using (school_id = public.current_school_id() and public.is_admin());

-- results: student/parent ko sirf published exam ke apne result
drop policy if exists results_read on public.results;
create policy results_read on public.results for select to authenticated using (school_id = public.current_school_id()
  and (public.is_office() or public.teacher_has_class(class_id)
       or (public.exam_results_visible(exam_id)
           and exists (select 1 from public.students s where s.id = student_id and (s.parent_user_id = auth.uid() or s.user_id = auth.uid())))));

revoke all on public.exam_schedule, public.question_papers from anon;
grant select, insert, update, delete on public.exam_schedule, public.question_papers to authenticated;

-- Audit trail (Examination History ke liye)
drop trigger if exists audit_exams on public.exams;
create trigger audit_exams after insert or update or delete on public.exams for each row execute function public.audit_row();
drop trigger if exists audit_exam_schedule on public.exam_schedule;
create trigger audit_exam_schedule after insert or update or delete on public.exam_schedule for each row execute function public.audit_row();
drop trigger if exists audit_question_papers on public.question_papers;
create trigger audit_question_papers after insert or update or delete on public.question_papers for each row execute function public.audit_row();

-- ---------------------------------------------------------------------
-- 7) Storage
--    school-files: exam papers ka folder alag qaide se (admin / us class ka teacher), baqi folders pehle jaise (staff).
--    school-logos: public bucket (logo login page par bhi nazar aata hai). Likhna sirf owner/administrator, sirf apne school code ke folder mein.
-- ---------------------------------------------------------------------
update storage.buckets set file_size_limit = 10485760 where id = 'school-files';

drop policy if exists school_files_staff on storage.objects;
create policy school_files_staff on storage.objects for all to authenticated
  using (bucket_id = 'school-files' and (storage.foldername(name))[1] = public.current_school_id()::text and public.is_staff()
         and coalesce((storage.foldername(name))[2], '') <> 'exams')
  with check (bucket_id = 'school-files' and (storage.foldername(name))[1] = public.current_school_id()::text and public.is_staff()
         and coalesce((storage.foldername(name))[2], '') <> 'exams');

drop policy if exists school_files_exams_read on storage.objects;
drop policy if exists school_files_exams_ins on storage.objects;
drop policy if exists school_files_exams_upd on storage.objects;
drop policy if exists school_files_exams_del on storage.objects;
create policy school_files_exams_read on storage.objects for select to authenticated
  using (bucket_id = 'school-files' and public.exam_file_access(name));
create policy school_files_exams_ins on storage.objects for insert to authenticated
  with check (bucket_id = 'school-files' and public.exam_file_access(name));
create policy school_files_exams_upd on storage.objects for update to authenticated
  using (bucket_id = 'school-files' and public.exam_file_access(name)) with check (bucket_id = 'school-files' and public.exam_file_access(name));
create policy school_files_exams_del on storage.objects for delete to authenticated
  using (bucket_id = 'school-files' and public.exam_file_access(name) and public.is_admin());

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('school-logos', 'school-logos', true, 2097152, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do update set public = true, file_size_limit = 2097152, allowed_mime_types = array['image/png', 'image/jpeg', 'image/webp'];

drop policy if exists school_logos_read on storage.objects;
drop policy if exists school_logos_ins on storage.objects;
drop policy if exists school_logos_upd on storage.objects;
drop policy if exists school_logos_del on storage.objects;
create policy school_logos_read on storage.objects for select to anon, authenticated using (bucket_id = 'school-logos');
create policy school_logos_ins on storage.objects for insert to authenticated
  with check (bucket_id = 'school-logos' and (storage.foldername(name))[1] = public.current_school_code() and public.current_role_name() in ('school_owner', 'administrator'));
create policy school_logos_upd on storage.objects for update to authenticated
  using (bucket_id = 'school-logos' and (storage.foldername(name))[1] = public.current_school_code() and public.current_role_name() in ('school_owner', 'administrator'))
  with check (bucket_id = 'school-logos' and (storage.foldername(name))[1] = public.current_school_code() and public.current_role_name() in ('school_owner', 'administrator'));
create policy school_logos_del on storage.objects for delete to authenticated
  using (bucket_id = 'school-logos' and (storage.foldername(name))[1] = public.current_school_code() and public.current_role_name() in ('school_owner', 'administrator'));

-- Login page par school ka logo: sirf naye public logo ka raasta wapas hota hai (koi UUID nahi, sirf School Code wala folder).
drop function if exists public.public_schools();
drop function if exists public.public_school_by_code(text);
create function public.public_schools()
returns table (school_code text, name text, city text, school_type text, logo_path text)
language sql stable security definer set search_path = public as
$$ select s.school_code, s.name, s.city, s.school_type, case when s.logo_path like 'pub:%' then s.logo_path end
   from public.schools s where s.is_active and s.listed_publicly order by s.name $$;
create function public.public_school_by_code(p_code text)
returns table (school_code text, name text, city text, school_type text, logo_path text)
language sql stable security definer set search_path = public as
$$ select s.school_code, s.name, s.city, s.school_type, case when s.logo_path like 'pub:%' then s.logo_path end
   from public.schools s where s.is_active and s.school_code = upper(btrim(p_code)) $$;
revoke all on function public.public_schools() from public;
revoke all on function public.public_school_by_code(text) from public;
grant execute on function public.public_schools() to anon, authenticated;
grant execute on function public.public_school_by_code(text) to anon, authenticated;

-- ---------------------------------------------------------------------
-- 8) Check
-- ---------------------------------------------------------------------
do $$
declare bad int;
begin
  select count(*) into bad from public.results r join public.exams e on e.id = r.exam_id and e.school_id = r.school_id where e.class_id <> r.class_id;
  raise notice 'VERIFY 1 (results jo apni exam ki class se alag hain - 0 hona chahiye; agar > 0 hai to purana data check karein): %', bad;
  raise notice 'VERIFY 2 (exams): % rows, exam_schedule/question_papers tayyar', (select count(*) from public.exams);
end $$;
