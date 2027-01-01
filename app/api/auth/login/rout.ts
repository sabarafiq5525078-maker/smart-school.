import { NextResponse } from 'next/server';
import { adminClient, anonClient, clientIp, rateLimited } from '@/lib/server';

export const runtime = 'nodejs';
const GENERIC = 'School, email ya password ghalat hai.';
const fail = (error: string, status: number, extra: Record<string, unknown> = {}) => NextResponse.json({ error, ...extra }, { status, headers: { 'Cache-Control': 'no-store' } });

// School-gated login. Password sirf yahan (server par) verify hota hai, aur token tabhi milta hai jab
// account usi school ka ho jo user ne select kiya. Ghalat koshishein DB mein gini jati hain (lockout).
export async function POST(req: Request) {
  const b = await req.json().catch(() => ({}));
  const platform = b.platform === true;
  const code = String(b.school_code || '').trim().toUpperCase().slice(0, 32);
  let email = String(b.email || '').trim().toLowerCase().slice(0, 254);   // may also be the School Username (owner login)
  const password = String(b.password || '').slice(0, 200);
  if (!email || !password || (!platform && !code)) return fail(GENERIC, 400);

  const ip = clientIp(req);
  if (rateLimited(`login-ip:${ip}`, 30, 60_000)) return fail('Bohat zyada requests. Ek minute baad try karein.', 429);

  const admin = adminClient();
  let school: { id: string; name: string; school_code: string; is_active: boolean; username: string | null; email: string } | null = null;
  let badIdentifier = false;
  if (!platform) {
    const { data } = await admin.from('schools').select('id, name, school_code, is_active, username, email').eq('school_code', code).maybeSingle();
    if (!data) return fail(GENERIC, 401);
    if (!data.is_active) return fail('Is school ka account abhi band hai. Platform admin se rabta karein.', 403);
    school = data;
    // Owner can type the School Username instead of the email; it is resolved here, on the server, to that school's owner email
    if (!email.includes('@')) { if (school.username && email === school.username.toLowerCase()) email = school.email.toLowerCase(); else badIdentifier = true; }
  } else if (!email.includes('@')) badIdentifier = true;
  const sid = school?.id ?? null;

  // 1) Lock check password dekhne se PEHLE (taake lock ke dauran guess na ho sake)
  const lock = await admin.rpc('login_lock_seconds', { p_school: sid, p_email: email, p_ip: ip });
  const wait = Number(lock.data || 0);
  if (wait > 0) return fail(`Bohat zyada ghalat koshishein. ${Math.ceil(wait / 60)} minute baad dobara try karein, ya school admin se unlock karwayein.`, 429, { locked: true, retry_after: wait });

  const record = (success: boolean, reason: string) => admin.rpc('record_login_attempt', { p_school: sid, p_email: email, p_ip: ip, p_success: success, p_reason: reason });

  // 2) Password verify (Supabase Auth, bcrypt)
  const { data: s, error } = badIdentifier ? { data: { session: null, user: null }, error: new Error('bad identifier') } : await anonClient().auth.signInWithPassword({ email, password });
  if (error || !s.session || !s.user) {
    await record(false, 'bad_credentials');
    const again = Number((await admin.rpc('login_lock_seconds', { p_school: sid, p_email: email, p_ip: ip })).data || 0);
    if (again > 0) return fail(`Bohat zyada ghalat koshishein. ${Math.ceil(again / 60)} minute ke liye login band kar diya gaya hai.`, 429, { locked: true, retry_after: again });
    return fail(GENERIC, 401);
  }

  // 3) Account usi school ka hona chahiye jo select hua (ya platform login ke liye super_admin)
  const { data: me } = await admin.from('profiles').select('school_id, role').eq('id', s.user.id).maybeSingle();
  const allowed = platform ? me?.role === 'super_admin' : !!me && me.role !== 'super_admin' && me.school_id === sid;
  if (!allowed) {
    await admin.auth.admin.signOut(s.session.access_token).catch(() => {}); // token foran invalid
    await record(false, platform ? 'not_platform_admin' : 'wrong_school');
    return fail(GENERIC, 401);
  }

  await record(true, 'ok');
  return NextResponse.json({
    access_token: s.session.access_token, refresh_token: s.session.refresh_token,
    role: me!.role, school: school ? { code: school.school_code, name: school.name } : null,
  }, { headers: { 'Cache-Control': 'no-store' } });
}
