import { NextResponse } from 'next/server';
import { adminClient, bearer, rateLimited, userClient } from '@/lib/server';
import { checkPassword } from '@/lib/password';

export const runtime = 'nodejs';
const ALLOWED = ['administrator', 'principal', 'accountant', 'teacher', 'parent', 'student'];

export async function POST(req: Request) {
  const token = bearer(req);
  if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { data: u } = await userClient(token).auth.getUser(token);
  if (!u.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (rateLimited(`users:${u.user.id}`, 20, 60_000)) return NextResponse.json({ error: 'Bohat zyada requests. Thori der baad try karein.' }, { status: 429 });

  const admin = adminClient();
  const { data: me } = await admin.from('profiles').select('school_id, role').eq('id', u.user.id).maybeSingle();
  if (!me?.school_id || !['school_owner', 'administrator'].includes(me.role)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const b = await req.json().catch(() => ({}));
  const email = String(b.email || '').trim().toLowerCase(); const password = String(b.password || ''); const full_name = String(b.full_name || '').trim().slice(0, 120);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return NextResponse.json({ error: 'Email sahi nahi.' }, { status: 400 });
  { const pr = checkPassword(password, { email, name: full_name }); if (pr.length) return NextResponse.json({ error: pr.join(' ') }, { status: 400 }); }
  if (!full_name) return NextResponse.json({ error: 'Name zaroori hai.' }, { status: 400 });
  if (!ALLOWED.includes(b.role)) return NextResponse.json({ error: 'Invalid role.' }, { status: 400 });
  if (b.role === 'administrator' && me.role !== 'school_owner') return NextResponse.json({ error: 'Sirf owner administrator bana sakta hai.' }, { status: 403 });

  const { data: created, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name } });
  if (error || !created.user) return NextResponse.json({ error: error?.message || 'User nahi bana' }, { status: 400 });
  // school_id hamesha caller ke school ka – client se kabhi nahi liya jata
  const { error: pe } = await admin.from('profiles').insert({ id: created.user.id, school_id: me.school_id, full_name, role: b.role });
  if (pe) { await admin.auth.admin.deleteUser(created.user.id); return NextResponse.json({ error: pe.message }, { status: 400 }); }
  return NextResponse.json({ ok: true });
}
