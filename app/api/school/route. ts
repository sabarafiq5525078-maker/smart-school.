import { NextResponse } from 'next/server';
import { adminClient, bearer, rateLimited, userClient } from '@/lib/server';
import { checkPassword } from '@/lib/password';

export const runtime = 'nodejs';
const err = (m: string, s = 400) => NextResponse.json({ error: m }, { status: s, headers: { 'Cache-Control': 'no-store' } });
const TYPES = ['Primary', 'Middle', 'High', 'Higher Secondary', 'Montessori', 'Academy', 'College'];

// Platform admin naya school banata hai: School ID/Code khud generate, owner account, strong password.
export async function POST(req: Request) {
  const token = bearer(req); if (!token) return err('Unauthorized', 401);
  const { data: u } = await userClient(token).auth.getUser(token); if (!u.user) return err('Unauthorized', 401);
  if (rateLimited(`schools:${u.user.id}`, 10, 60_000)) return err('Bohat zyada requests. Thori der baad try karein.', 429);
  const admin = adminClient();
  const { data: me } = await admin.from('profiles').select('role').eq('id', u.user.id).maybeSingle();
  if (me?.role !== 'super_admin') return err('Forbidden', 403);

  const b = await req.json().catch(() => ({}));
  const school_name = String(b.school_name || '').trim().slice(0, 150);
  const owner_name = String(b.owner_name || '').trim().slice(0, 120);
  const email = String(b.email || '').trim().toLowerCase();
  const password = String(b.password || ''); const confirm = String(b.confirm || '');
  if (!school_name) return err('School name zaroori hai.');
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return err('Email sahi nahi.');
  if (password !== confirm) return err('Dono passwords match nahi kar rahe.');
  const problems = checkPassword(password, { email, name: school_name });
  if (problems.length) return err(problems.join(' '));
  const school_type = TYPES.includes(b.school_type) ? b.school_type : 'High';

  const meta = { school_name, full_name: owner_name || school_name, phone: String(b.phone || '').slice(0, 30), city: String(b.city || '').slice(0, 80), address: String(b.address || '').slice(0, 200), school_type, student_count: String(b.student_count || '').replace(/\D/g, '').slice(0, 6) };
  // DB trigger (handle_new_user) school + school_owner profile + unique school_code khud banata hai
  const { data: created, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: meta });
  if (error || !created.user) return err(error?.message || 'Account nahi bana.');
  const { data: p } = await admin.from('profiles').select('school_id').eq('id', created.user.id).maybeSingle();
  const { data: sc } = p?.school_id ? await admin.from('schools').select('id, name, school_code').eq('id', p.school_id).maybeSingle() : { data: null };
  if (!sc) { await admin.auth.admin.deleteUser(created.user.id); return err('School nahi ban saka. Migration 001/003 chali hui hai?', 500); }
  return NextResponse.json({ ok: true, school_code: sc.school_code, name: sc.name, owner_email: email }, { headers: { 'Cache-Control': 'no-store' } });
}
