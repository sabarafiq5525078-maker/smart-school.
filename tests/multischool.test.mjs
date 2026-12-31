// LIVE test (asli Supabase + deployed/dev site chahiye). Do schools (A, B) pehle banayein.
//   SITE=https://yoursite.netlify.app SUPABASE_URL=.. SUPABASE_ANON_KEY=..
//   A_CODE=SS-.. A_EMAIL=.. A_PASS=..  B_CODE=SS-.. B_EMAIL=.. B_PASS=..  node tests/multischool.test.mjs
// Dhyan: "lockout" test B_EMAIL par 5 ghalat koshishein karta hai - phir B ko Security page se Unlock karna parega (ya 15 min).
import { createClient } from '@supabase/supabase-js';
const E = process.env; const need = ['SITE', 'SUPABASE_URL', 'SUPABASE_ANON_KEY', 'A_CODE', 'A_EMAIL', 'A_PASS', 'B_CODE', 'B_EMAIL', 'B_PASS'];
if (need.some((k) => !E[k])) { console.error('Env missing: ' + need.filter((k) => !E[k]).join(', ')); process.exit(1); }
let fail = 0; const ok = (n, c) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${n}`); if (!c) fail++; };
const login = (code, email, password) => fetch(`${E.SITE}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ school_code: code, email, password }) }).then(async (r) => ({ status: r.status, j: await r.json().catch(() => ({})) }));
const client = async (tok) => { const c = createClient(E.SUPABASE_URL, E.SUPABASE_ANON_KEY, { auth: { persistSession: false } }); await c.auth.setSession({ access_token: tok.access_token, refresh_token: tok.refresh_token }); return c; };

const a = await login(E.A_CODE, E.A_EMAIL, E.A_PASS); ok('1. A password works for A', a.status === 200 && !!a.j.access_token);
const b = await login(E.B_CODE, E.B_EMAIL, E.B_PASS); ok('2. B password works for B', b.status === 200 && !!b.j.access_token);
ok('3. A credentials rejected on B school', (await login(E.B_CODE, E.A_EMAIL, E.A_PASS)).status === 401);
ok('4. B credentials rejected on A school', (await login(E.A_CODE, E.B_EMAIL, E.B_PASS)).status === 401);
ok('5. wrong password rejected', (await login(E.A_CODE, E.A_EMAIL, 'Wrong#Pass123')).status === 401);
const sees = async (t, own) => { const r = await t.from('students').select('school_id'); return !r.error && (r.data || []).every((x) => x.school_id === own); };
const A = await client(a.j), B = await client(b.j);
const sa = (await A.from('profiles').select('school_id').eq('id', (await A.auth.getUser()).data.user.id).single()).data.school_id;
const sb = (await B.from('profiles').select('school_id').eq('id', (await B.auth.getUser()).data.user.id).single()).data.school_id;
ok('6. A sees only A students', await sees(A, sa)); ok('7. B sees only B students', await sees(B, sb));
ok('8. B cannot insert into A school', !!(await B.from('classes').insert({ name: 'x', school_id: sa })).error);
ok('9. anon cannot read students', ((await createClient(E.SUPABASE_URL, E.SUPABASE_ANON_KEY).from('students').select('id')).data || []).length === 0);
const pub = await createClient(E.SUPABASE_URL, E.SUPABASE_ANON_KEY).rpc('public_schools'); ok('10. public list has no UUIDs/private fields', !pub.error && pub.data.every((s) => Object.keys(s).sort().join() === 'city,name,school_code,school_type'));
ok('11. login_attempts not readable by users', !!(await A.from('login_attempts').select('id')).error || ((await A.from('login_attempts').select('id')).data || []).length === 0);
await A.auth.signOut({ scope: 'global' });
ok('12. old A token dead after global logout', !!(await A.from('students').select('id').limit(1)).error || ((await client(a.j).then((c) => c.from('students').select('id'))).data || []).length === 0);
let last; for (let i = 0; i < 6; i++) last = await login(E.B_CODE, E.B_EMAIL, 'Wrong#Pass123');
ok('13. lockout after repeated failures', last.status === 429);
ok('14. correct password also blocked while locked', (await login(E.B_CODE, E.B_EMAIL, E.B_PASS)).status === 429);
console.log(fail ? `\n${fail} TEST(S) FAILED` : '\nAll multi-school tests passed'); process.exit(fail ? 1 : 0);
