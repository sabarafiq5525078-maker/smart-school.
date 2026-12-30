import { NextResponse } from 'next/server';
import { adminClient, anonClient, clientIp, rateLimited } from '@/lib/server';
import { checkPassword } from '@/lib/password';
import { LOGO_MAX_BYTES, USERNAME_RE, validateSchoolFields } from '@/lib/registration';

export const runtime = 'nodejs';
const H = { 'Cache-Control': 'no-store' };
const fail = (error: string, status = 400, fields: Record<string, string> = {}) => NextResponse.json({ error, fields }, { status, headers: H });

// Real file type from the first bytes (the browser-sent MIME type alone can be faked). SVG is refused on purpose (can carry scripts).
function sniffImage(b: Uint8Array): { ext: string; mime: string } | null {
  if (b.length > 12 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return { ext: 'png', mime: 'image/png' };
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { ext: 'jpg', mime: 'image/jpeg' };
  if (b.length > 12 && b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return { ext: 'webp', mime: 'image/webp' };
  return null;
}

// Live "is this username free?" check for the form. Returns only yes/no, rate limited.
export async function GET(req: Request) {
  if (rateLimited(`regname:${clientIp(req)}`, 40, 60_000)) return fail('Too many checks. Please wait a moment.', 429);
  const u = String(new URL(req.url).searchParams.get('username') || '').trim().toLowerCase();
  if (!USERNAME_RE.test(u)) return NextResponse.json({ available: false, reason: 'format' }, { headers: H });
  const { data, error } = await adminClient().rpc('school_registration_conflicts', { p_email: '', p_username: u, p_name: '', p_address: '' });
  if (error) return fail('Could not check the username right now.', 500);
  return NextResponse.json({ available: !(data as string[] || []).includes('username') }, { headers: H });
}

// STEP 1 - Register Your School. Everything is re-validated here; the browser is never trusted.
export async function POST(req: Request) {
  const ip = clientIp(req);
  if (rateLimited(`regschool:${ip}`, 6, 10 * 60_000)) return fail('Too many registration attempts. Please try again in a few minutes.', 429);
  let form: FormData;
  try { form = await req.formData(); } catch { return fail('The form could not be read. Please try again.'); }
  const str = (k: string) => String(form.get(k) ?? '');

  const v = validateSchoolFields({
    school_name: str('school_name'), principal_name: str('principal_name'), email: str('email'), phone: str('phone'),
    address: str('address'), city: str('city'), username: str('username'),
  });
  const fields: Record<string, string> = { ...v.errors };
  const password = str('password'); const confirm = str('confirm');
  if (!password) fields.password = 'Password is required.';
  else { const pr = checkPassword(password, { email: v.clean.email, name: v.clean.school_name }); if (pr.length) fields.password = pr.join(' '); }
  if (!fields.password && password !== confirm) fields.confirm = 'The two passwords do not match.';

  const logo = form.get('logo');
  let img: { ext: string; mime: string } | null = null; let bytes: Uint8Array | null = null;
  if (!(logo instanceof File) || logo.size === 0) fields.logo = 'Please upload your school logo.';
  else if (logo.size > LOGO_MAX_BYTES) fields.logo = 'The logo must be 2 MB or smaller.';
  else { bytes = new Uint8Array(await logo.arrayBuffer()); img = sniffImage(bytes); if (!img) fields.logo = 'The logo must be a PNG, JPG or WebP image.'; }
  if (Object.keys(fields).length) return fail('Please fix the highlighted fields.', 422, fields);

  const c = v.clean; const admin = adminClient();

  // Duplicate school protection (same email, same username, or same school name at the same address)
  const { data: dup, error: dupErr } = await admin.rpc('school_registration_conflicts', { p_email: c.email, p_username: c.username, p_name: c.school_name, p_address: c.address });
  if (dupErr) return fail('Registration is not available right now. Is migration 005 installed? (' + dupErr.message + ')', 500);
  const d = (dup as string[]) || [];
  if (d.length) {
    const f: Record<string, string> = {};
    if (d.includes('email')) f.email = 'A school is already registered with this email address.';
    if (d.includes('username')) f.username = 'This username is already taken. Please choose another one.';
    if (d.includes('school')) f.school_name = 'A school with this name is already registered at this address.';
    return fail('This school looks like it is already registered.', 409, f);
  }

  const verify = process.env.SCHOOL_SIGNUP_EMAIL_VERIFICATION !== 'off';   // default: owner must confirm the email first
  const meta = { school_name: c.school_name, principal_name: c.principal_name, full_name: c.principal_name, phone: c.phone, address: c.address, city: c.city, school_type: 'High', username: c.username };
  const origin = process.env.NEXT_PUBLIC_SITE_URL || new URL(req.url).origin;

  let uid: string | null = null;
  if (verify) {
    const { data, error } = await anonClient().auth.signUp({ email: c.email, password, options: { emailRedirectTo: `${origin}/login`, data: meta } });
    if (error) return fail(/already|registered/i.test(error.message) ? 'This email address is already in use.' : /database error/i.test(error.message) ? 'A school with these details is already registered.' : error.message, 400, /already|registered/i.test(error.message) ? { email: 'This email address is already in use.' } : {});
    uid = data.user?.id ?? null;
  } else {
    const { data, error } = await admin.auth.admin.createUser({ email: c.email, password, email_confirm: true, user_metadata: meta });
    if (error || !data.user) return fail(/already|registered/i.test(error?.message || '') ? 'This email address is already in use.' : /database error/i.test(error?.message || '') ? 'A school with these details is already registered.' : error?.message || 'The account could not be created.', 400, /already|registered/i.test(error?.message || '') ? { email: 'This email address is already in use.' } : {});
    uid = data.user.id;
  }

  const { data: prof } = uid ? await admin.from('profiles').select('school_id').eq('id', uid).maybeSingle() : { data: null };
  if (!prof?.school_id) {
    // With e-mail confirmation on, Supabase answers "success" for an e-mail that already has an account but creates nothing.
    return fail('This email address is already in use. Log in, or use a different email.', 409, { email: 'This email address is already in use.' });
  }
  const sid = prof.school_id as string;
  const rollback = async (m: string) => { if (uid) await admin.auth.admin.deleteUser(uid).catch(() => {}); await admin.from('schools').delete().eq('id', sid); return fail(m, 500); };

  // Logo goes into the public school-logos bucket (same place Settings -> School Logo uses), in this school's own code folder
  const { data: me } = await admin.from('schools').select('school_code').eq('id', sid).maybeSingle();
  if (!me?.school_code) return rollback('The school could not be saved. Please try again.');
  const key = `${me.school_code}/logo-${Date.now()}.${img!.ext}`;
  const up = await admin.storage.from('school-logos').upload(key, bytes!, { contentType: img!.mime, upsert: false, cacheControl: '31536000' });
  if (up.error) return rollback('The logo could not be saved, so nothing was registered. Please try again. (' + up.error.message + ')');
  const { error: ue } = await admin.from('schools').update({ logo_path: `pub:${key}` }).eq('id', sid);
  if (ue) return rollback('The school could not be saved. Please try again. (' + ue.message + ')');

  const { data: sc } = await admin.from('schools').select('name, school_code, username').eq('id', sid).maybeSingle();
  const out: Record<string, unknown> = { ok: true, school_code: sc?.school_code, name: sc?.name, username: sc?.username, email: c.email, needs_verification: verify };
  if (!verify) {
    // Verification switched off by the platform owner: sign the new owner straight in so Step 2 opens immediately
    const { data: s } = await anonClient().auth.signInWithPassword({ email: c.email, password });
    if (s?.session) out.session = { access_token: s.session.access_token, refresh_token: s.session.refresh_token };
  }
  return NextResponse.json(out, { headers: H });
}
