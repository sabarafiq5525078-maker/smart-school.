-- =====================================================================
-- SMART SCHOOL - complete multi-tenant schema with Row Level Security
-- Run this ONCE in Supabase -> SQL Editor.
-- Har school-owned table me school_id hai; RLS har query par school check karti hai.
-- =====================================================================
create extension if not exists pgcrypto;

-- ---------- Plans (platform level) ----------
create table public.plans (
  code text primary key, name text not null,
  monthly_price_pkr int not null default 0, annual_price_pkr int not null default 0,
  student_limit int not null, user_limit int not null,
  features text[] not null default '{}', active boolean not null default true
);
insert into public.plans(code,name,monthly_price_pkr,annual_price_pkr,student_limit,user_limit,features) values
 ('trial','Free Trial',0,0,100,5,'{"14 din ka trial","Students, Attendance, Fees","Basic reports"}'),
 ('basic','Basic',3000,30000,300,15,'{"Students & Teachers","Attendance & Fees","Timetable","Reports (CSV/Print)"}'),
 ('professional','Professional',8000,80000,1000,50,'{"Sab Basic features","AI Assistant","Exams & Results","Library, Transport, Inventory"}'),
 ('enterprise','Enterprise',20000,200000,10000,500,'{"Sab Professional features","Priority support","Custom setup"}');

-- ---------- Schools & profiles ----------
create table public.schools (
  id uuid primary key default gen_random_uuid(),
  name text not null, email text not null, phone text, address text, city text,
  school_type text, student_count int, logo_path text,
  plan_code text not null default 'trial' references public.plans(code),
  plan_expires_at timestamptz not null default (now() + interval '14 days'),
  payment_status text not null default 'trial',
  created_at timestamptz not null default now()
);
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  school_id uuid references public.schools(id) on delete cascade,
  full_name text,
  role text not null check (role in ('super_admin','school_owner','administrator','principal','accountant','teacher','parent','student')),
  created_at timestamptz not null default now()
);
create index on public.profiles(school_id);

-- ---------- Helper functions (security definer, tenant aware) ----------
create function public.current_school_id() returns uuid language sql stable security definer set search_path=public as
$$ select school_id from public.profiles where id = auth.uid() $$;
create function public.current_role_name() returns text language sql stable security definer set search_path=public as
$$ select role from public.profiles where id = auth.uid() $$;
create function public.is_admin() returns boolean language sql stable security definer set search_path=public as
$$ select coalesce(public.current_role_name() in ('school_owner','administrator','principal'), false) $$;
create function public.can_finance() returns boolean language sql stable security definer set search_path=public as
$$ select coalesce(public.current_role_name() in ('school_owner','administrator','accountant'), false) $$;
create function public.is_office() returns boolean language sql stable security definer set search_path=public as
$$ select coalesce(public.current_role_name() in ('school_owner','administrator','principal','accountant'), false) $$;
create function public.is_staff() returns boolean language sql stable security definer set search_path=public as
$$ select coalesce(public.current_role_name() in ('school_owner','administrator','principal','accountant','teacher'), false) $$;
create function public.is_super_admin() returns boolean language sql stable security definer set search_path=public as
$$ select coalesce(public.current_role_name() = 'super_admin', false) $$;

-- ---------- Core tables ----------
create table public.classes (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null default public.current_school_id() references public.schools(id) on delete cascade,
  name text not null, section text not null default '', sort_order int not null default 0,
  created_at timestamptz not null default now(),
  unique (school_id, name, section), unique (id, school_id)
);
create table public.subjects (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null default public.current_school_id() references public.schools(id) on delete cascade,
  name text not null, class_id uuid, created_at timestamptz not null default now(),
  unique (id, school_id),
  foreign key (class_id, school_id) references public.classes(id, school_id) on delete cascade
);
create table public.teachers (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null default public.current_school_id() references public.schools(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete set null,
  full_name text not null, teacher_code text not null, qualification text, subject_specialization text,
  experience_years int, contact text, email text, address text, joining_date date, photo_path text,
  created_at timestamptz not null default now(),
  unique (id, school_id), unique (school_id, teacher_code)
);
create table public.teacher_classes (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null default public.current_school_id() references public.schools(id) on delete cascade,
  teacher_user_id uuid not null references public.profiles(id) on delete cascade,
  class_id uuid not null, created_at timestamptz not null default now(),
  unique (teacher_user_id, class_id),
  foreign key (class_id, school_id) references public.classes(id, school_id) on delete cascade
);
create function public.teacher_has_class(cid uuid) returns boolean language sql stable security definer set search_path=public as
$$ select exists (select 1 from public.teacher_classes where teacher_user_id = auth.uid() and class_id = cid and school_id = public.current_school_id()) $$;

create table public.students (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null default public.current_school_id() references public.schools(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete set null,
  parent_user_id uuid references public.profiles(id) on delete set null,
  full_name text not null, student_code text not null, father_name text, mother_name text, dob date,
  gender text check (gender in ('Male','Female','Other')), admission_no text, class_id uuid not null,
  roll_no text, contact text, parent_contact text, address text, admission_date date, previous_school text,
  photo_path text, status text not null default 'active' check (status in ('active','transferred','left')),
  created_at timestamptz not null default now(),
  unique (id, school_id), unique (school_id, student_code),
  foreign key (class_id, school_id) references public.classes(id, school_id)
);
create index on public.students(school_id, class_id);

create table public.attendance (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null default public.current_school_id() references public.schools(id) on delete cascade,
  student_id uuid not null, class_id uuid not null, date date not null,
  status text not null check (status in ('present','absent','late','leave')),
  marked_by uuid default auth.uid(), created_at timestamptz not null default now(),
  unique (student_id, date),
  foreign key (student_id, school_id) references public.students(id, school_id) on delete cascade,
  foreign key (class_id, school_id) references public.classes(id, school_id)
);
create index on public.attendance(school_id, date);
create table public.teacher_attendance (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null default public.current_school_id() references public.schools(id) on delete cascade,
  teacher_id uuid not null, date date not null default current_date,
  status text not null check (status in ('present','absent','late','leave')),
  created_at timestamptz not null default now(),
  unique (teacher_id, date),
  foreign key (teacher_id, school_id) references public.teachers(id, school_id) on delete cascade
);

create table public.fees (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null default public.current_school_id() references public.schools(id) on delete cascade,
  student_id uuid not null, class_id uuid not null, title text not null,
  fee_type text not null default 'monthly' check (fee_type in ('monthly','admission','exam','transport','other')),
  month text, amount numeric(12,2) not null check (amount >= 0),
  discount numeric(12,2) not null default 0 check (discount >= 0),
  late_fee numeric(12,2) not null default 0 check (late_fee >= 0),
  paid numeric(12,2) not null default 0,
  balance numeric(12,2) generated always as (amount - discount + late_fee - paid) stored,
  due_date date, created_at timestamptz not null default now(),
  unique (id, school_id),
  foreign key (student_id, school_id) references public.students(id, school_id) on delete cascade,
  foreign key (class_id, school_id) references public.classes(id, school_id)
);
create index on public.fees(school_id, class_id);
create table public.payments (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null default public.current_school_id() references public.schools(id) on delete cascade,
  fee_id uuid not null, student_id uuid not null, amount numeric(12,2) not null check (amount > 0),
  paid_on date not null default current_date, method text not null default 'cash', receipt_no text,
  created_by uuid default auth.uid(), created_at timestamptz not null default now(),
  foreign key (fee_id, school_id) references public.fees(id, school_id) on delete cascade
);
create index on public.payments(school_id, paid_on);

create table public.exams (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null default public.current_school_id() references public.schools(id) on delete cascade,
  name text not null, exam_type text, class_id uuid not null, start_date date, total_marks int not null default 100,
  created_at timestamptz not null default now(), unique (id, school_id),
  foreign key (class_id, school_id) references public.classes(id, school_id) on delete cascade
);
-- Pakistani board style grading (A1 80+, A 70+, B 60+, C 50+, D 40+, E 33+, F)
create function public.grade_for(pct numeric) returns text language sql immutable as
$$ select case when pct >= 80 then 'A1' when pct >= 70 then 'A' when pct >= 60 then 'B' when pct >= 50 then 'C'
               when pct >= 40 then 'D' when pct >= 33 then 'E' else 'F' end $$;
create table public.results (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null default public.current_school_id() references public.schools(id) on delete cascade,
  exam_id uuid not null, student_id uuid not null, class_id uuid not null, subject_id uuid not null,
  total_marks numeric(8,2) not null check (total_marks > 0),
  obtained_marks numeric(8,2) not null check (obtained_marks >= 0),
  percentage numeric(6,2) generated always as (round(obtained_marks * 100.0 / total_marks, 2)) stored,
  grade text generated always as (public.grade_for(round(obtained_marks * 100.0 / total_marks, 2))) stored,
  result text generated always as (case when obtained_marks * 100.0 / total_marks >= 33 then 'Pass' else 'Fail' end) stored,
  created_at timestamptz not null default now(),
  check (obtained_marks <= total_marks),
  unique (exam_id, student_id, subject_id),
  foreign key (exam_id, school_id) references public.exams(id, school_id) on delete cascade,
  foreign key (student_id, school_id) references public.students(id, school_id) on delete cascade,
  foreign key (class_id, school_id) references public.classes(id, school_id),
  foreign key (subject_id, school_id) references public.subjects(id, school_id) on delete cascade
);
create index on public.results(school_id, class_id);

create table public.timetable (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null default public.current_school_id() references public.schools(id) on delete cascade,
  class_id uuid not null, day text not null check (day in ('Mon','Tue','Wed','Thu','Fri','Sat')),
  period int not null check (period between 1 and 12), start_time text, end_time text,
  subject_id uuid, teacher_id uuid, room text, is_break boolean not null default false,
  created_at timestamptz not null default now(),
  unique (class_id, day, period),
  foreign key (class_id, school_id) references public.classes(id, school_id) on delete cascade,
  foreign key (subject_id, school_id) references public.subjects(id, school_id) on delete set null (subject_id),
  foreign key (teacher_id, school_id) references public.teachers(id, school_id) on delete set null (teacher_id)
);
-- Conflict prevention: teacher double-booking & room conflicts
create unique index timetable_teacher_slot on public.timetable(school_id, teacher_id, day, period) where teacher_id is not null;
create unique index timetable_room_slot on public.timetable(school_id, room, day, period) where room is not null and room <> '';

-- ---------- Other modules ----------
create table public.notices (id uuid primary key default gen_random_uuid(), school_id uuid not null default public.current_school_id() references public.schools(id) on delete cascade, title text not null, body text, publish_date date default current_date, audience text default 'all', created_at timestamptz not null default now());
create table public.events (id uuid primary key default gen_random_uuid(), school_id uuid not null default public.current_school_id() references public.schools(id) on delete cascade, title text not null, event_date date not null, description text, created_at timestamptz not null default now());
create table public.library_books (id uuid primary key default gen_random_uuid(), school_id uuid not null default public.current_school_id() references public.schools(id) on delete cascade, title text not null, author text, isbn text, copies int not null default 1, created_at timestamptz not null default now(), unique (id, school_id));
create table public.library_issues (id uuid primary key default gen_random_uuid(), school_id uuid not null default public.current_school_id() references public.schools(id) on delete cascade, book_id uuid not null, student_id uuid not null, issue_date date not null default current_date, due_date date, return_date date, created_at timestamptz not null default now(),
  foreign key (book_id, school_id) references public.library_books(id, school_id) on delete cascade,
  foreign key (student_id, school_id) references public.students(id, school_id) on delete cascade);
create table public.transport_vehicles (id uuid primary key default gen_random_uuid(), school_id uuid not null default public.current_school_id() references public.schools(id) on delete cascade, vehicle_no text not null, route text, driver_name text, driver_phone text, capacity int, fee_amount numeric(12,2), created_at timestamptz not null default now());
create table public.inventory_items (id uuid primary key default gen_random_uuid(), school_id uuid not null default public.current_school_id() references public.schools(id) on delete cascade, item_name text not null, category text, quantity int not null default 0, location text, condition text, created_at timestamptz not null default now());
create table public.staff_leaves (id uuid primary key default gen_random_uuid(), school_id uuid not null default public.current_school_id() references public.schools(id) on delete cascade, teacher_id uuid not null, from_date date not null, to_date date not null, reason text, status text not null default 'pending' check (status in ('pending','approved','rejected')), created_at timestamptz not null default now(),
  foreign key (teacher_id, school_id) references public.teachers(id, school_id) on delete cascade);
create table public.payroll (id uuid primary key default gen_random_uuid(), school_id uuid not null default public.current_school_id() references public.schools(id) on delete cascade, teacher_id uuid not null, month text not null, amount numeric(12,2) not null, status text not null default 'unpaid' check (status in ('unpaid','paid')), paid_on date, created_at timestamptz not null default now(),
  foreign key (teacher_id, school_id) references public.teachers(id, school_id) on delete cascade);
create table public.complaints (id uuid primary key default gen_random_uuid(), school_id uuid not null default public.current_school_id() references public.schools(id) on delete cascade, from_name text, from_type text, category text, description text not null, status text not null default 'open', created_by uuid default auth.uid(), created_at timestamptz not null default now());
create table public.visitors (id uuid primary key default gen_random_uuid(), school_id uuid not null default public.current_school_id() references public.schools(id) on delete cascade, visitor_name text not null, purpose text, whom_to_meet text, visit_date date not null default current_date, time_in text, time_out text, created_at timestamptz not null default now());
create table public.admissions (id uuid primary key default gen_random_uuid(), school_id uuid not null default public.current_school_id() references public.schools(id) on delete cascade, applicant_name text not null, father_name text, class_applied text, contact text, status text not null default 'new' check (status in ('new','reviewing','accepted','rejected')), created_at timestamptz not null default now());
create table public.documents (id uuid primary key default gen_random_uuid(), school_id uuid not null default public.current_school_id() references public.schools(id) on delete cascade, title text not null, doc_type text, file_path text, created_at timestamptz not null default now());
create table public.meetings (id uuid primary key default gen_random_uuid(), school_id uuid not null default public.current_school_id() references public.schools(id) on delete cascade, title text not null, meeting_date date, agenda text, minutes text, created_at timestamptz not null default now());
create table public.emergency_contacts (id uuid primary key default gen_random_uuid(), school_id uuid not null default public.current_school_id() references public.schools(id) on delete cascade, student_id uuid not null, contact_name text not null, relation text, phone text not null, created_at timestamptz not null default now(),
  foreign key (student_id, school_id) references public.students(id, school_id) on delete cascade);
create table public.parent_messages (id uuid primary key default gen_random_uuid(), school_id uuid not null default public.current_school_id() references public.schools(id) on delete cascade, student_id uuid not null, subject text not null, body text not null, status text not null default 'draft' check (status in ('draft','approved','sent')), created_at timestamptz not null default now(),
  foreign key (student_id, school_id) references public.students(id, school_id) on delete cascade);
create table public.notifications (id uuid primary key default gen_random_uuid(), school_id uuid not null default public.current_school_id() references public.schools(id) on delete cascade, user_id uuid references public.profiles(id) on delete cascade, title text not null, message text, created_at timestamptz not null default now());
create table public.audit_logs (id uuid primary key default gen_random_uuid(), school_id uuid, user_id uuid, table_name text, action text, row_id uuid, created_at timestamptz not null default now());
create index on public.audit_logs(school_id, created_at desc);
create table public.login_events (id uuid primary key default gen_random_uuid(), school_id uuid, user_id uuid not null, user_agent text, created_at timestamptz not null default now());

-- ---------- Triggers ----------
create function public.handle_new_user() returns trigger language plpgsql security definer set search_path=public as $$
declare sid uuid; m jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
begin
  if m ? 'school_name' then
    insert into public.schools(name,email,phone,address,city,school_type,student_count)
    values (m->>'school_name', new.email, m->>'phone', m->>'address', m->>'city', m->>'school_type', nullif(m->>'student_count','')::int)
    returning id into sid;
    insert into public.profiles(id,school_id,full_name,role) values (new.id, sid, coalesce(m->>'full_name', m->>'school_name'), 'school_owner');
  end if;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

create function public.set_class_from_student() returns trigger language plpgsql security definer set search_path=public as $$
begin
  select class_id into new.class_id from public.students where id = new.student_id and school_id = new.school_id;
  if new.class_id is null then raise exception 'Student is not part of your school'; end if;
  return new;
end $$;
create trigger attendance_class before insert on public.attendance for each row execute function public.set_class_from_student();
create trigger fees_class before insert on public.fees for each row execute function public.set_class_from_student();
create trigger results_class before insert on public.results for each row execute function public.set_class_from_student();

create function public.payments_before() returns trigger language plpgsql security definer set search_path=public as $$
declare sid uuid; bal numeric;
begin
  select student_id, balance into sid, bal from public.fees where id = new.fee_id and school_id = new.school_id;
  if sid is null then raise exception 'Fee record not found in your school'; end if;
  new.student_id := sid;
  if new.receipt_no is null then new.receipt_no := 'R-' || to_char(now(),'YYMMDD') || '-' || substr(replace(gen_random_uuid()::text,'-',''),1,6); end if;
  if tg_op = 'INSERT' and new.amount > bal then raise exception 'Payment (%) pending balance (%) se zyada hai', new.amount, bal; end if;
  return new;
end $$;
create trigger payments_b before insert or update on public.payments for each row execute function public.payments_before();
create function public.payments_after() returns trigger language plpgsql security definer set search_path=public as $$
declare fid uuid;
begin
  if tg_op = 'DELETE' then fid := old.fee_id; else fid := new.fee_id; end if;
  update public.fees set paid = (select coalesce(sum(amount),0) from public.payments where fee_id = fid) where id = fid;
  return null;
end $$;
create trigger payments_a after insert or update or delete on public.payments for each row execute function public.payments_after();

create function public.check_student_limit() returns trigger language plpgsql security definer set search_path=public as $$
declare lim int; exp timestamptz; cnt int;
begin
  select p.student_limit, s.plan_expires_at into lim, exp from public.schools s join public.plans p on p.code = s.plan_code where s.id = new.school_id;
  if exp < now() then raise exception 'Subscription expire ho chuki hai. Plan renew karein.'; end if;
  select count(*) into cnt from public.students where school_id = new.school_id;
  if cnt >= lim then raise exception 'Aap ke plan ki student limit (%) poori ho gayi', lim; end if;
  return new;
end $$;
create trigger students_limit before insert on public.students for each row execute function public.check_student_limit();

create function public.audit_row() returns trigger language plpgsql security definer set search_path=public as $$
declare r record;
begin
  if tg_op = 'DELETE' then r := old; else r := new; end if;
  insert into public.audit_logs(school_id,user_id,table_name,action,row_id) values (r.school_id, auth.uid(), tg_table_name, tg_op, r.id);
  return null;
end $$;
do $$ declare t text; begin
  foreach t in array array['students','teachers','fees','payments','results','payroll','classes','timetable','teacher_classes'] loop
    execute format('create trigger audit_%1$s after insert or update or delete on public.%1$I for each row execute function public.audit_row()', t);
  end loop;
end $$;

-- ---------- RPCs ----------
create function public.log_login(ua text) returns void language sql security definer set search_path=public as
$$ insert into public.login_events(school_id,user_id,user_agent) values (public.current_school_id(), auth.uid(), left(ua,300)) $$;
create function public.admin_set_plan(p_school uuid, p_plan text, p_expires timestamptz, p_status text) returns void language plpgsql security definer set search_path=public as $$
begin
  if not public.is_super_admin() then raise exception 'Not allowed'; end if;
  update public.schools set plan_code = p_plan, plan_expires_at = p_expires, payment_status = p_status where id = p_school;
end $$;

-- ---------- Row Level Security ----------
alter table public.plans enable row level security;
alter table public.schools enable row level security;
alter table public.profiles enable row level security;
create policy plans_read on public.plans for select to anon, authenticated using (active or public.is_super_admin());
create policy plans_write on public.plans for all to authenticated using (public.is_super_admin()) with check (public.is_super_admin());
create policy schools_read on public.schools for select to authenticated using (id = public.current_school_id() or public.is_super_admin());
create policy schools_update on public.schools for update to authenticated
  using (id = public.current_school_id() and public.current_role_name() in ('school_owner','administrator'))
  with check (id = public.current_school_id());
create policy profiles_read on public.profiles for select to authenticated using (id = auth.uid() or school_id = public.current_school_id());
create policy profiles_update on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- Any school member can read; only admins write
do $$ declare t text; begin
  foreach t in array array['classes','subjects','notices','events','timetable','exams','transport_vehicles'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "%1$s_read" on public.%1$I for select to authenticated using (school_id = public.current_school_id())', t);
    execute format('create policy "%1$s_ins" on public.%1$I for insert to authenticated with check (school_id = public.current_school_id() and public.is_admin())', t);
    execute format('create policy "%1$s_upd" on public.%1$I for update to authenticated using (school_id = public.current_school_id() and public.is_admin()) with check (school_id = public.current_school_id() and public.is_admin())', t);
    execute format('create policy "%1$s_del" on public.%1$I for delete to authenticated using (school_id = public.current_school_id() and public.is_admin())', t);
  end loop;
end $$;
-- Staff can read; only admins write
do $$ declare t text; begin
  foreach t in array array['teachers','teacher_classes','teacher_attendance','library_books','library_issues','inventory_items','staff_leaves','visitors','admissions','documents','meetings','emergency_contacts','parent_messages'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "%1$s_read" on public.%1$I for select to authenticated using (school_id = public.current_school_id() and public.is_staff())', t);
    execute format('create policy "%1$s_ins" on public.%1$I for insert to authenticated with check (school_id = public.current_school_id() and public.is_admin())', t);
    execute format('create policy "%1$s_upd" on public.%1$I for update to authenticated using (school_id = public.current_school_id() and public.is_admin()) with check (school_id = public.current_school_id() and public.is_admin())', t);
    execute format('create policy "%1$s_del" on public.%1$I for delete to authenticated using (school_id = public.current_school_id() and public.is_admin())', t);
  end loop;
end $$;

-- students
alter table public.students enable row level security;
create policy students_read on public.students for select to authenticated using (school_id = public.current_school_id()
  and (public.is_office() or public.teacher_has_class(class_id) or parent_user_id = auth.uid() or user_id = auth.uid()));
create policy students_ins on public.students for insert to authenticated with check (school_id = public.current_school_id() and public.is_admin());
create policy students_upd on public.students for update to authenticated using (school_id = public.current_school_id() and public.is_admin()) with check (school_id = public.current_school_id() and public.is_admin());
create policy students_del on public.students for delete to authenticated using (school_id = public.current_school_id() and public.is_admin());

-- attendance (teacher: only assigned classes)
alter table public.attendance enable row level security;
create policy attendance_read on public.attendance for select to authenticated using (school_id = public.current_school_id()
  and (public.is_office() or public.teacher_has_class(class_id)
       or exists (select 1 from public.students s where s.id = student_id and (s.parent_user_id = auth.uid() or s.user_id = auth.uid()))));
create policy attendance_ins on public.attendance for insert to authenticated with check (school_id = public.current_school_id() and (public.is_admin() or public.teacher_has_class(class_id)));
create policy attendance_upd on public.attendance for update to authenticated using (school_id = public.current_school_id() and (public.is_admin() or public.teacher_has_class(class_id))) with check (school_id = public.current_school_id() and (public.is_admin() or public.teacher_has_class(class_id)));
create policy attendance_del on public.attendance for delete to authenticated using (school_id = public.current_school_id() and public.is_admin());

-- results (teacher: only assigned classes)
alter table public.results enable row level security;
create policy results_read on public.results for select to authenticated using (school_id = public.current_school_id()
  and (public.is_office() or public.teacher_has_class(class_id)
       or exists (select 1 from public.students s where s.id = student_id and (s.parent_user_id = auth.uid() or s.user_id = auth.uid()))));
create policy results_ins on public.results for insert to authenticated with check (school_id = public.current_school_id() and (public.is_admin() or public.teacher_has_class(class_id)));
create policy results_upd on public.results for update to authenticated using (school_id = public.current_school_id() and (public.is_admin() or public.teacher_has_class(class_id))) with check (school_id = public.current_school_id() and (public.is_admin() or public.teacher_has_class(class_id)));
create policy results_del on public.results for delete to authenticated using (school_id = public.current_school_id() and public.is_admin());

-- fees & payments (accountant/owner/admin; parents & students see own)
alter table public.fees enable row level security;
alter table public.payments enable row level security;
create policy fees_read on public.fees for select to authenticated using (school_id = public.current_school_id()
  and (public.can_finance() or exists (select 1 from public.students s where s.id = student_id and (s.parent_user_id = auth.uid() or s.user_id = auth.uid()))));
create policy fees_ins on public.fees for insert to authenticated with check (school_id = public.current_school_id() and public.can_finance());
create policy fees_upd on public.fees for update to authenticated using (school_id = public.current_school_id() and public.can_finance()) with check (school_id = public.current_school_id() and public.can_finance());
create policy fees_del on public.fees for delete to authenticated using (school_id = public.current_school_id() and public.can_finance());
create policy payments_read on public.payments for select to authenticated using (school_id = public.current_school_id()
  and (public.can_finance() or exists (select 1 from public.students s where s.id = student_id and (s.parent_user_id = auth.uid() or s.user_id = auth.uid()))));
create policy payments_ins on public.payments for insert to authenticated with check (school_id = public.current_school_id() and public.can_finance());
create policy payments_upd on public.payments for update to authenticated using (school_id = public.current_school_id() and public.can_finance()) with check (school_id = public.current_school_id() and public.can_finance());
create policy payments_del on public.payments for delete to authenticated using (school_id = public.current_school_id() and public.can_finance());

-- payroll (confidential: finance roles only)
alter table public.payroll enable row level security;
create policy payroll_all on public.payroll for all to authenticated using (school_id = public.current_school_id() and public.can_finance()) with check (school_id = public.current_school_id() and public.can_finance());

-- complaints
alter table public.complaints enable row level security;
create policy complaints_read on public.complaints for select to authenticated using (school_id = public.current_school_id() and (public.is_admin() or created_by = auth.uid()));
create policy complaints_ins on public.complaints for insert to authenticated with check (school_id = public.current_school_id());
create policy complaints_upd on public.complaints for update to authenticated using (school_id = public.current_school_id() and public.is_admin()) with check (school_id = public.current_school_id());
create policy complaints_del on public.complaints for delete to authenticated using (school_id = public.current_school_id() and public.is_admin());

-- notifications / audit / login events
alter table public.notifications enable row level security;
create policy notifications_read on public.notifications for select to authenticated using (school_id = public.current_school_id() and (user_id is null or user_id = auth.uid()));
create policy notifications_ins on public.notifications for insert to authenticated with check (school_id = public.current_school_id() and public.is_admin());
create policy notifications_del on public.notifications for delete to authenticated using (school_id = public.current_school_id() and public.is_admin());
alter table public.audit_logs enable row level security;
create policy audit_read on public.audit_logs for select to authenticated using (school_id = public.current_school_id() and public.is_admin());
alter table public.login_events enable row level security;
create policy login_read on public.login_events for select to authenticated using (user_id = auth.uid() or (school_id = public.current_school_id() and public.is_admin()));

-- ---------- Column level protection ----------
revoke all on all tables in schema public from anon;
grant select on public.plans to anon;
revoke update on public.schools from authenticated;
grant update (name, phone, address, city, school_type, student_count, logo_path) on public.schools to authenticated;
revoke update on public.profiles from authenticated;
grant update (full_name) on public.profiles to authenticated;
revoke insert, update on public.fees from authenticated;
grant insert (school_id, student_id, class_id, title, fee_type, month, amount, discount, late_fee, due_date) on public.fees to authenticated;
grant update (title, fee_type, month, amount, discount, late_fee, due_date) on public.fees to authenticated;
revoke insert, update, delete on public.audit_logs from authenticated;
revoke insert, update, delete on public.login_events from authenticated;

-- ---------- Private file storage (school-wise folders) ----------
insert into storage.buckets (id, name, public) values ('school-files', 'school-files', false) on conflict (id) do nothing;
create policy school_files_staff on storage.objects for all to authenticated
  using (bucket_id = 'school-files' and (storage.foldername(name))[1] = public.current_school_id()::text and public.is_staff())
  with check (bucket_id = 'school-files' and (storage.foldername(name))[1] = public.current_school_id()::text and public.is_staff());
create policy school_files_logo_read on storage.objects for select to authenticated
  using (bucket_id = 'school-files' and (storage.foldername(name))[1] = public.current_school_id()::text and (storage.foldername(name))[2] = 'logo');
