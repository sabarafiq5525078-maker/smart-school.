// Cross-school isolation test. Do alag schools register karein, dono ke owner login se chalayein:
//   SUPABASE_URL=... SUPABASE_ANON_KEY=... A_EMAIL=.. A_PASS=.. B_EMAIL=.. B_PASS=.. node tests/isolation.test.mjs
import { createClient } from '@supabase/supabase-js';
const { SUPABASE_URL, SUPABASE_ANON_KEY, A_EMAIL, A_PASS, B_EMAIL, B_PASS } = process.env;
if (!SUPABASE_URL || !A_EMAIL || !B_EMAIL) { console.error('Env variables set karein (file ke top par dekhein).'); process.exit(1); }
const login = async (e, p) => { const c = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: false } }); const { error } = await c.auth.signInWithPassword({ email: e, password: p }); if (error) throw error; return c; };
let fail = 0; const ok = (name, cond) => { console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}`); if (!cond) fail++; };

const A = await login(A_EMAIL, A_PASS), B = await login(B_EMAIL, B_PASS);
const sid = async (c) => (await c.from('profiles').select('school_id').maybeSingle()).data.school_id;
const [sa, sb] = [await sid(A), await sid(B)];
ok('schools have different IDs', sa !== sb);

// A creates data
const cls = await A.from('classes').insert({ name: 'ISO-TEST-' + Date.now() }).select().single(); ok('A can create class', !cls.error);
const stu = await A.from('students').insert({ full_name: 'Iso Student', student_code: 'ISO' + Date.now(), class_id: cls.data.id }).select().single(); ok('A can create student', !stu.error);

// B must NOT see / touch A's data
for (const t of ['classes', 'students', 'fees', 'attendance', 'results', 'payroll', 'teachers', 'audit_logs']) {
  const r = await B.from(t).select('school_id'); ok(`B sees no rows of school A in ${t}`, !r.error && (r.data || []).every((x) => x.school_id === sb));
}
ok('B cannot read A student by ID', ((await B.from('students').select('id').eq('id', stu.data.id)).data || []).length === 0);
ok('B cannot update A student', ((await B.from('students').update({ full_name: 'hacked' }).eq('id', stu.data.id).select()).data || []).length === 0);
ok('B cannot delete A student', ((await B.from('students').delete().eq('id', stu.data.id).select()).data || []).length === 0);
ok('B cannot insert into A school', !!(await B.from('classes').insert({ name: 'x', school_id: sa })).error);
ok('B cannot attach student to A class', !!(await B.from('students').insert({ full_name: 'x', student_code: 'x' + Date.now(), class_id: cls.data.id })).error);
ok('B cannot change its plan', !!(await B.from('schools').update({ plan_code: 'enterprise' }).eq('id', sb)).error);
ok('B cannot read A private files', !!(await B.storage.from('school-files').createSignedUrl(`${sa}/x.txt`, 30)).error);

// cleanup
await A.from('students').delete().eq('id', stu.data.id); await A.from('classes').delete().eq('id', cls.data.id);
console.log(fail ? `\n${fail} TEST(S) FAILED` : '\nAll isolation tests passed'); process.exit(fail ? 1 : 0);
