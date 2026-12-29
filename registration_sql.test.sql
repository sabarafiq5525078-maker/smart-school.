\set ON_ERROR_STOP off
\pset tuples_only on
\pset format unaligned
create schema if not exists t;
drop table if exists t.res; create table t.res(n serial, name text, ok boolean, detail text);

-- run a statement as a logged-in user; returns 'OK' or 'ERR: message'
create or replace function t.try(uid uuid, stmt text) returns text language plpgsql as $$
declare r text;
begin
  begin
    perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
    execute 'set local role authenticated';
    execute stmt;
    execute 'reset role';
    return 'OK';
  exception when others then
    execute 'reset role';
    get stacked diagnostics r = message_text;
    return 'ERR: ' || r;
  end;
end $$;
-- scalar value as a logged-in user
create or replace function t.val(uid uuid, q text) returns text language plpgsql as $$
declare r text;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  begin execute q into r; exception when others then execute 'reset role'; return 'ERR: ' || sqlerrm; end;
  execute 'reset role';
  return r;
end $$;
create or replace function t.check(nm text, cond boolean, detail text default '') returns void language sql as
$$ insert into t.res(name, ok, detail) values (nm, coalesce(cond, false), detail) $$;

-- ---------- fixtures: two schools via the auth trigger (exactly what sign-up does) ----------
insert into auth.users(id, email, encrypted_password, email_confirmed_at, raw_user_meta_data) values
 ('a0000000-0000-0000-0000-00000000000a','owner.a@alpha.test', crypt('x', gen_salt('bf')), now(),
   '{"school_name":"Alpha Public School","address":"12 Mall Road, Lahore","phone":"042-111-222","city":"Lahore","school_type":"High","principal_name":"Mr. Alpha","username":"alpha-school"}'),
 ('b0000000-0000-0000-0000-00000000000b','owner.b@beta.test', crypt('x', gen_salt('bf')), now(),
   '{"school_name":"Beta Grammar School","address":"7 Canal View, Karachi","phone":"021-333-444","city":"Karachi","school_type":"High","principal_name":"Ms. Beta","username":"beta_grammar"}');
select t.check('trigger created school A with principal+username', (select principal_name='Mr. Alpha' and username='alpha-school' and email='owner.a@alpha.test' from public.schools where name='Alpha Public School'));
select t.check('owner profile uses principal name + school_owner role', (select full_name='Mr. Alpha' and role='school_owner' from public.profiles where id='a0000000-0000-0000-0000-00000000000a'));

-- teacher + parent in school A
insert into auth.users(id,email) values ('a1000000-0000-0000-0000-000000000001','teacher@alpha.test'),('a2000000-0000-0000-0000-000000000002','parent@alpha.test');
insert into public.profiles(id, school_id, full_name, role)
 select 'a1000000-0000-0000-0000-000000000001', school_id, 'Teacher T', 'teacher' from public.profiles where id='a0000000-0000-0000-0000-00000000000a';
insert into public.profiles(id, school_id, full_name, role)
 select 'a2000000-0000-0000-0000-000000000002', school_id, 'Parent P', 'parent' from public.profiles where id='a0000000-0000-0000-0000-00000000000a';

\set A '''a0000000-0000-0000-0000-00000000000a'''
\set B '''b0000000-0000-0000-0000-00000000000b'''
\set T '''a1000000-0000-0000-0000-000000000001'''
\set P '''a2000000-0000-0000-0000-000000000002'''

-- ================= STEP 2: classes =================
select t.check('A: register Class 1 / A', t.try(:A, $$select public.register_class('Class 1','a','Mrs. Khan','2026-2027',2)$$) = 'OK');
select t.check('A: register Class 1 / B', t.try(:A, $$select public.register_class('Class 1','B','Mr. Ali','2026-2027',30)$$) = 'OK');
select t.check('A: register Class 10 / A', t.try(:A, $$select public.register_class('Class 10','A','Ms. Sara','2026-2027',40)$$) = 'OK');
select t.check('A: register Class 2 / A', t.try(:A, $$select public.register_class('Class 2','A','Ms. Zoya','2026-27',35)$$) = 'OK');
select t.check('A: duplicate class (case-insensitive) rejected', t.try(:A, $$select public.register_class('  class   1 ','A','X','2026',10)$$) like 'ERR: %already registered%', t.try(:A, $$select public.register_class('  class   1 ','A','X','2026',10)$$));
select t.check('B: same class name allowed in a different school', t.try(:B, $$select public.register_class('Class 1','A','Mrs. Beta','2026-2027',25)$$) = 'OK');
select t.check('class stored uppercase section + linked to A school', (select count(*)=4 from public.classes c join public.schools s on s.id=c.school_id where s.name='Alpha Public School' and c.section = upper(c.section)));
select t.check('sort_order numeric (Class 2 before Class 10)', (select array_agg(c.name order by c.sort_order, c.name, c.section) = array['Class 1','Class 1','Class 2','Class 10'] from public.classes c join public.schools s on s.id=c.school_id where s.name='Alpha Public School'));
select t.check('class: empty name rejected', t.try(:A, $$select public.register_class('','A','T','2026',10)$$) like 'ERR: Class name is required%');
select t.check('class: empty section rejected', t.try(:A, $$select public.register_class('Class 3','','T','2026',10)$$) like 'ERR: Section is required%');
select t.check('class: bad section rejected', t.try(:A, $$select public.register_class('Class 3','A B!','T','2026',10)$$) like 'ERR: Section can only%');
select t.check('class: empty teacher rejected', t.try(:A, $$select public.register_class('Class 3','A','  ','2026',10)$$) like 'ERR: Class teacher name is required%');
select t.check('class: bad year rejected', t.try(:A, $$select public.register_class('Class 3','A','T','next year',10)$$) like 'ERR: Academic year must%');
select t.check('class: capacity 0 rejected', t.try(:A, $$select public.register_class('Class 3','A','T','2026',0)$$) like 'ERR: Total student capacity must%');
select t.check('class: capacity null rejected', t.try(:A, $$select public.register_class('Class 3','A','T','2026',null)$$) like 'ERR: Total student capacity is required%');
select t.check('class: capacity 5000 rejected', t.try(:A, $$select public.register_class('Class 3','A','T','2026',5000)$$) like 'ERR: Total student capacity must%');
select t.check('role: teacher cannot register class', t.try(:T, $$select public.register_class('Class 9','A','T','2026',10)$$) like 'ERR: Only the School Owner%');
select t.check('role: parent cannot register class', t.try(:P, $$select public.register_class('Class 9','A','T','2026',10)$$) like 'ERR: Only the School Owner%');
create or replace function t.try_anon(stmt text) returns text language plpgsql as $$
declare r text;
begin
  begin execute 'set local role anon'; execute stmt; execute 'reset role'; return 'OK';
  exception when others then execute 'reset role'; get stacked diagnostics r = message_text; return 'ERR: ' || r; end;
end $$;
select t.check('anon cannot call register_class', t.try_anon($$select public.register_class('Class 9','A','T','2026',10)$$) like 'ERR: permission denied%', t.try_anon($$select public.register_class('Class 9','A','T','2026',10)$$));
select t.check('anon cannot call register_student', t.try_anon($$select public.register_student(null,'N','F','2016-01-01','Male','Z','0300-1234567','a@b.co','addr',current_date,null)$$) like 'ERR: permission denied%');
select t.check('anon cannot read students', t.try_anon($$select count(*) from public.students$$) like 'ERR: permission denied%');

-- ================= STEP 3: students =================
create temp table ids as select
  (select c.id from public.classes c join public.schools s on s.id=c.school_id where s.name='Alpha Public School' and c.name='Class 1' and c.section='A') as a1a,
  (select c.id from public.classes c join public.schools s on s.id=c.school_id where s.name='Alpha Public School' and c.name='Class 1' and c.section='B') as a1b,
  (select c.id from public.classes c join public.schools s on s.id=c.school_id where s.name='Beta Grammar School') as b1a;
grant select on ids to authenticated;

create or replace function t.reg(uid uuid, cls uuid, nm text, fa text, adm text, em text default 'parent@mail.com', ph text default '0300-1234567', dob date default '2016-05-10', gen text default 'Male', adr text default 'House 5, Street 2', ad date default current_date, prev text default null) returns text language sql as $$
  select t.try(uid, format('select public.register_student(%L,%L,%L,%L,%L,%L,%L,%L,%L,%L,%L)', cls, nm, fa, dob, gen, adm, ph, em, adr, ad, prev)) $$;

select t.check('A: register first student in Class 1/A', t.reg(:A, (select a1a from ids), 'Ahmed Raza', 'Raza Khan', 'ADM-001') = 'OK');
select t.check('student saved in the right school/class with all fields', (select count(*)=1 from public.students s join ids on true where s.class_id=ids.a1a and s.admission_no='ADM-001' and s.parent_email='parent@mail.com' and s.father_name='Raza Khan' and s.school_id=(select school_id from public.profiles where id=:A) and s.status='active' and s.roll_no is not null and s.student_code like 'STU-%'));
select t.check('duplicate admission no rejected (same school, other class, different case)', t.reg(:A, (select a1b from ids), 'Bilal Nawaz', 'Nawaz', ' adm-001 ') like 'ERR: Admission number "adm-001" is already used by Ahmed Raza%', t.reg(:A, (select a1b from ids), 'Bilal Nawaz', 'Nawaz', ' adm-001 '));
select t.check('same admission no allowed in another school', t.reg(:B, (select b1a from ids), 'Ahmed Raza', 'Raza Khan', 'ADM-001') = 'OK');
select t.check('duplicate student (name+father) in same class rejected', t.reg(:A, (select a1a from ids), 'ahmed  raza', 'RAZA KHAN', 'ADM-777') like 'ERR: %already registered in Class 1 - Section A%');
select t.check('B cannot register into school A class', t.reg(:B, (select a1a from ids), 'Spy Student', 'Spy', 'ADM-900') like 'ERR: The selected class was not found in your school.');
select t.check('A cannot register into school B class', t.reg(:A, (select b1a from ids), 'Spy Student', 'Spy', 'ADM-901') like 'ERR: The selected class was not found in your school.');
select t.check('teacher cannot register students', t.reg(:T, (select a1a from ids), 'Tea Cher', 'Father', 'ADM-902') like 'ERR: Only the School Owner%');
select t.check('parent cannot register students', t.reg(:P, (select a1a from ids), 'Par Ent', 'Father', 'ADM-903') like 'ERR: Only the School Owner%');
select t.check('2nd student fills capacity (cap 2)', t.reg(:A, (select a1a from ids), 'Sana Malik', 'Malik', 'ADM-002', gen => 'Female') = 'OK');
select t.check('capacity enforced (Class 1/A is full)', t.reg(:A, (select a1a from ids), 'Third Child', 'Dad', 'ADM-003') like 'ERR: Class 1 - Section A is full (capacity 2)%', t.reg(:A, (select a1a from ids), 'Third Child', 'Dad', 'ADM-003'));
select t.check('other section of same class still accepts', t.reg(:A, (select a1b from ids), 'Third Child', 'Dad', 'ADM-003') = 'OK');
select t.check('roll numbers increase per class', (select array_agg(roll_no order by roll_no::int) = array['1','2'] from public.students s join ids on s.class_id=ids.a1a));
-- validation
select t.check('val: empty name', t.reg(:A, (select a1b from ids), ' ', 'F', 'V1') like 'ERR: Student full name is required%');
select t.check('val: empty father', t.reg(:A, (select a1b from ids), 'N', ' ', 'V2') like 'ERR: Father''s name is required%');
select t.check('val: empty admission no', t.reg(:A, (select a1b from ids), 'N', 'F', ' ') like 'ERR: Admission number is required%');
select t.check('val: bad email', t.reg(:A, (select a1b from ids), 'N', 'F', 'V3', em => 'not-an-email') like 'ERR: Parent email address is not valid%');
select t.check('val: bad phone', t.reg(:A, (select a1b from ids), 'N', 'F', 'V4', ph => 'abc') like 'ERR: Parent contact number is not valid%');
select t.check('val: short phone', t.reg(:A, (select a1b from ids), 'N', 'F', 'V4', ph => '12345') like 'ERR: Parent contact number is not valid%');
select t.check('val: dob in future', t.reg(:A, (select a1b from ids), 'N', 'F', 'V5', dob => current_date + 5) like 'ERR: Date of birth is not valid%');
select t.check('val: dob too old', t.reg(:A, (select a1b from ids), 'N', 'F', 'V6', dob => '1950-01-01') like 'ERR: Date of birth is not valid%');
select t.check('val: bad gender', t.reg(:A, (select a1b from ids), 'N', 'F', 'V7', gen => 'Robot') like 'ERR: Please choose a gender%');
select t.check('val: empty address', t.reg(:A, (select a1b from ids), 'N', 'F', 'V8', adr => '') like 'ERR: Home address is required%');
select t.check('val: admission before birth', t.reg(:A, (select a1b from ids), 'N', 'F', 'V9', ad => '2010-01-01') like 'ERR: Admission date cannot be before%');
select t.check('val: previous school optional (ok when given)', t.reg(:A, (select a1b from ids), 'Optional Kid', 'Dad', 'OPT-1', prev => 'City School') = 'OK');
select t.check('val: no class chosen', t.try(:A, $$select public.register_student(null,'N','F','2016-01-01','Male','Z','0300-1234567','a@b.co','addr',current_date,null)$$) like 'ERR: Please choose the school, class and section first%');
select t.check('failed attempts saved nothing', (select count(*) = 4 from public.students where school_id=(select school_id from public.profiles where id=:A)), (select count(*)::text from public.students where school_id=(select school_id from public.profiles where id=:A)));

-- ================= isolation (RLS) + overview =================
select t.check('A sees only own students via RLS', t.val(:A, 'select count(*) from public.students')::int = 4 and t.val(:B, 'select count(*) from public.students')::int = 1);
select t.check('A sees only own classes via RLS', t.val(:A, 'select count(*) from public.classes')::int = 4 and t.val(:B, 'select count(*) from public.classes')::int = 1);
select t.check('overview(A): 4 classes, 4 students, school A', (t.val(:A, 'select jsonb_array_length(public.registration_overview()->''classes'')')::int = 4) and (t.val(:A, 'select public.registration_overview()->''school''->>''name''') = 'Alpha Public School') and (t.val(:A, 'select (public.registration_overview()->>''students_total'')::int')::int = 4));
select t.check('overview(B) has no A data', t.val(:B, 'select jsonb_array_length(public.registration_overview()->''classes'')')::int = 1 and t.val(:B, 'select (public.registration_overview()->>''students_total'')::int')::int = 1);
select t.check('overview: teacher denied', t.try(:T, 'select public.registration_overview()') like 'ERR: Not allowed%');
select t.check('overview shows per-class student counts', t.val(:A, $$select (select (c->>'students')::int from jsonb_array_elements(public.registration_overview()->'classes') c where c->>'name'='Class 1' and c->>'section'='A')$$)::int = 2);
select t.check('direct insert into other school blocked by RLS', t.try(:B, format('insert into public.classes(school_id,name,section) values (%L,''Hack'',''Z'')', (select school_id from public.profiles where id=:A))) like 'ERR: %row-level security%');
select t.check('direct student insert for other school blocked', t.try(:B, format('insert into public.students(school_id,full_name,student_code,class_id) values (%L,''h'',''h'',%L)', (select school_id from public.profiles where id=:A), (select a1a from ids))) like 'ERR: %');

-- ================= duplicate school protection =================
select t.check('conflicts(): email', (select public.school_registration_conflicts('OWNER.A@alpha.test','new-one','New School','x')) = array['email']);
select t.check('conflicts(): username', (select public.school_registration_conflicts('n@n.co','ALPHA-School','New School','x')) = array['username']);
select t.check('conflicts(): same name+address', (select public.school_registration_conflicts('n@n.co','free-name','alpha public school ','12 mall road, lahore')) = array['school']);
select t.check('conflicts(): same name, different address OK', (select public.school_registration_conflicts('n@n.co','free-name','Alpha Public School','Another City')) = '{}');
select t.check('conflicts(): clean', (select public.school_registration_conflicts('n@n.co','free-name','Brand New','Somewhere')) = '{}');
select t.check('anon/authenticated cannot call conflicts()', t.try(:A, $$select public.school_registration_conflicts('a','b','c','d')$$) like 'ERR: permission denied%');
do $$ begin
  begin insert into auth.users(id,email,raw_user_meta_data) values (gen_random_uuid(),'other@x.test','{"school_name":"Zeta","address":"z","username":"ALPHA-school"}');
    perform t.check('db blocks duplicate username (case-insens)', false);
  exception when unique_violation then perform t.check('db blocks duplicate username (case-insens)', true); end;
  begin insert into auth.users(id,email,raw_user_meta_data) values (gen_random_uuid(),'Owner.A@Alpha.test','{"school_name":"Zeta2","address":"z"}');
    perform t.check('db blocks duplicate school email', false);
  exception when unique_violation then perform t.check('db blocks duplicate school email', true); end;
  begin insert into auth.users(id,email,raw_user_meta_data) values (gen_random_uuid(),'new@x.test','{"school_name":"ALPHA PUBLIC SCHOOL","address":" 12 mall road, lahore "}');
    perform t.check('db blocks duplicate school name+address', false);
  exception when unique_violation then perform t.check('db blocks duplicate school name+address', true); end;
  begin insert into auth.users(id,email,raw_user_meta_data) values (gen_random_uuid(),'new2@x.test','{"school_name":"Bad","address":"q","username":"Bad Name!"}');
    perform t.check('db blocks invalid username format', false);
  exception when check_violation then perform t.check('db blocks invalid username format', true); end;
end $$;
select t.check('login lookup by username (listed school)', (select count(*)=1 from public.public_school_by_code('Alpha-School')));
select t.check('login lookup by school code still works', (select count(*)=1 from public.public_school_by_code((select school_code from public.schools where name='Beta Grammar School'))));
select t.check('owner B can hide school from public list', t.try(:B, $$select public.set_school_listing(false)$$) = 'OK');
select t.check('hidden school NOT opened by username', (select count(*)=0 from public.public_school_by_code('beta_grammar')));
select t.check('hidden school still opens by School Code', (select count(*)=1 from public.public_school_by_code((select school_code from public.schools where name='Beta Grammar School'))));

\echo
select format('%s  %s%s', case when ok then 'PASS' else 'FAIL' end, name, case when ok then '' else '   <-- '||coalesce(detail,'') end) from t.res order by n;
select format(E'\n%s passed, %s failed', count(*) filter (where ok), count(*) filter (where not ok)) from t.res;
