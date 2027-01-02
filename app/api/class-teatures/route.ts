import { NextResponse } from 'next/server';
import { adminClient, bearer, rateLimited, userClient } from '@/lib/server';
import { checkPassword } from '@/lib/password';

export const runtime = 'nodejs';
const MANAGERS = ['school_owner', 'administrator', 'principal'];
const err = (m: string, s = 400) => NextResponse.json({ error: m }, { status: s });

// Caller verify: token valid + role Principal/Admin/Owner. school_id hamesha server database se aata hai, client se nahi.
async function auth(req: Request) {
  const token = bearer(req); if (!token) return { e: err('Unauthorized', 401) };
  const { data: u } = await userClient(token).auth.getUser(token); if (!u.user) return { e: err('Unauthorized', 401) };
  if (rateLimited(`ct:${u.user.id}`, 40, 60_000)) return { e: err('Bohat zyada requests. Thori der baad try karein.', 429) };
  const admin = adminClient();
  const { data: me } = await admin.from('profiles').select('school_id, role').eq('id', u.user.id).maybeSingle();
  if (!me?.school_id || !MANAGERS.includes(me.role)) return { e: err('Forbidden', 403) };
  return { admin, school_id: me.school_id as string, uid: u.user.id };
}
const classInSchool = async (admin: any, class_id: string, school_id: string) => !!class_id && !!(await admin.from('classes').select('id').eq('id', class_id).eq('school_id', school_id).maybeSingle()).data;
const teacherInSchool = async (admin: any, user_id: string, school_id: string) => !!user_id && !!(await admin.from('profiles').select('id').eq('id', user_id).eq('school_id', school_id).eq('role', 'teacher').maybeSingle()).data;

export async function GET(req: Request) {
  const a = await auth(req); if (a.e) return a.e; const { admin, school_id } = a as any;
  const { data: profs } = await admin.from('profiles').select('id, full_name').eq('school_id', school_id).eq('role', 'teacher');
  const { data: links } = await admin.from('teacher_classes').select('teacher_user_id, class_id').eq('school_id', school_id);
  const out = await Promise.all((profs || []).map(async (p: any) => {
    const { data } = await admin.auth.admin.getUserById(p.id); const u: any = data?.user;
    return { user_id: p.id, full_name: p.full_name, email: u?.email || '', disabled: !!u?.banned_until && new Date(u.banned_until) > new Date(), class_ids: (links || []).filter((l: any) => l.teacher_user_id === p.id).map((l: any) => l.class_id) };
  }));
  return NextResponse.json({ teachers: out });
}

export async function POST(req: Request) {
  const a = await auth(req); if (a.e) return a.e; const { admin, school_id } = a as any;
  const b = await req.json().catch(() => ({}));
  const email = String(b.email || '').trim().toLowerCase(); const password = String(b.password || ''); const full_name = String(b.full_name || '').trim().slice(0, 120);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return err('Email sahi nahi.');
  { const pr = checkPassword(password, { email, name: full_name }); if (pr.length) return err(pr.join(' ')); }
  if (!full_name) return err('Naam zaroori hai.');
  if (!(await classInSchool(admin, b.class_id, school_id))) return err('Class nahi mili.', 404);

  const { data: created, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name } });
  if (error || !created.user) return err(error?.message || 'Account nahi bana.');
  const uid = created.user.id;
  const rollback = async (m: string) => { await admin.from('teacher_classes').delete().eq('teacher_user_id', uid); await admin.auth.admin.deleteUser(uid); return err(m); };
  const { error: pe } = await admin.from('profiles').insert({ id: uid, school_id, full_name, role: 'teacher' });
  if (pe) return rollback(pe.message);
  const { error: le } = await admin.from('teacher_classes').insert({ school_id, teacher_user_id: uid, class_id: b.class_id });
  if (le) return rollback(le.message);
  return NextResponse.json({ ok: true, user_id: uid });
}

export async function PATCH(req: Request) {
  const a = await auth(req); if (a.e) return a.e; const { admin, school_id } = a as any;
  const b = await req.json().catch(() => ({}));
  if (!(await teacherInSchool(admin, b.user_id, school_id))) return err('Teacher account nahi mila.', 404);
  switch (b.action) {
    case 'reset_password': {
      const pw = String(b.password || ''); { const pr = checkPassword(pw); if (pr.length) return err(pr.join(' ')); }
      const { error } = await admin.auth.admin.updateUserById(b.user_id, { password: pw }); if (error) return err(error.message); break;
    }
    case 'deactivate': { const { error } = await admin.auth.admin.updateUserById(b.user_id, { ban_duration: '876000h' }); if (error) return err(error.message); break; }
    case 'activate': { const { error } = await admin.auth.admin.updateUserById(b.user_id, { ban_duration: 'none' }); if (error) return err(error.message); break; }
    case 'assign': {
      if (!(await classInSchool(admin, b.class_id, school_id))) return err('Class nahi mili.', 404);
      const { error } = await admin.from('teacher_classes').upsert({ school_id, teacher_user_id: b.user_id, class_id: b.class_id }, { onConflict: 'teacher_user_id,class_id' }); if (error) return err(error.message); break;
    }
    case 'unassign': {
      if (!(await classInSchool(admin, b.class_id, school_id))) return err('Class nahi mili.', 404);
      const { error } = await admin.from('teacher_classes').delete().eq('teacher_user_id', b.user_id).eq('class_id', b.class_id).eq('school_id', school_id); if (error) return err(error.message); break;
    }
    default: return err('Invalid action.');
  }
  return NextResponse.json({ ok: true });
}
