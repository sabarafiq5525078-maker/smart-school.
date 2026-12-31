'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Loader2, MailCheck } from 'lucide-react';
import AuthShell from '@/components/AuthShell';
import PasswordField from '@/components/PasswordField';
import { FormField, PhotoPicker, StepThread } from '@/components/registration/ui';
import { supabase } from '@/lib/supabase';
import { setSelectedSchool } from '@/lib/session';
import { LOGO_MAX_BYTES, USERNAME_RE, validateSchoolFields } from '@/lib/registration';
import { checkPassword } from '@/lib/password';

type Done = { school_code: string; name: string; username: string; email: string; needs_verification: boolean; session?: { access_token: string; refresh_token: string } };

export default function Register() {
  const [f, setF] = useState({ school_name: '', principal_name: '', email: '', phone: '', address: '', city: '', username: '', password: '', confirm: '' });
  const [logo, setLogo] = useState<File | null>(null);
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [top, setTop] = useState(''); const [busy, setBusy] = useState(false); const [done, setDone] = useState<Done | null>(null);
  const [uname, setUname] = useState<'idle' | 'checking' | 'free' | 'taken'>('idle');
  const formRef = useRef<HTMLFormElement>(null);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => { setF({ ...f, [k]: e.target.value }); if (errs[k]) setErrs({ ...errs, [k]: '' }); };

  // live username availability (debounced)
  useEffect(() => {
    const u = f.username.trim().toLowerCase();
    if (!USERNAME_RE.test(u)) { setUname('idle'); return; }
    setUname('checking'); const t = setTimeout(async () => {
      try { const r = await fetch(`/api/register-school?username=${encodeURIComponent(u)}`); const j = await r.json(); setUname(j.available ? 'free' : 'taken'); } catch { setUname('idle'); }
    }, 450);
    return () => clearTimeout(t);
  }, [f.username]);

  const focusFirst = (e: Record<string, string>) => {
    const first = Object.keys(e).find((k) => e[k]); if (!first) return;
    setTimeout(() => (formRef.current?.querySelector(`[data-field="${first}"] input, [data-field="${first}"] textarea, [data-field="${first}"] button`) as HTMLElement | null)?.focus(), 30);
  };

  async function submit(ev: React.FormEvent) {
    ev.preventDefault(); setTop('');
    const v = validateSchoolFields(f); const e: Record<string, string> = { ...v.errors };
    if (!f.password) e.password = 'Password is required.'; else { const pr = checkPassword(f.password, { email: v.clean.email, name: v.clean.school_name }); if (pr.length) e.password = pr.join(' '); }
    if (!e.password && f.password !== f.confirm) e.confirm = 'The two passwords do not match.';
    if (!logo) e.logo = 'Please upload your school logo.';
    if (uname === 'taken') e.username = 'This username is already taken. Please choose another one.';
    setErrs(e); if (Object.keys(e).length) { setTop('Please fix the highlighted fields.'); focusFirst(e); return; }
    setBusy(true);
    try {
      const fd = new FormData(); Object.entries({ ...v.clean, password: f.password, confirm: f.confirm }).forEach(([k, val]) => fd.append(k, val)); fd.append('logo', logo!);
      const res = await fetch('/api/register-school', { method: 'POST', body: fd });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) { setErrs(j.fields || {}); setTop(j.error || 'Registration failed. Please try again.'); focusFirst(j.fields || {}); setBusy(false); return; }
      setDone(j);
    } catch (ex: any) { setTop(`Connection error: ${ex?.message || ex}`); }
    setBusy(false);
  }

  async function continueToStep2() {
    if (!done?.session) return;
    setBusy(true);
    const { error } = await supabase.auth.setSession(done.session);
    if (error) { setTop('Could not start your session. Please log in.'); setBusy(false); return; }
    setSelectedSchool({ code: done.school_code, name: done.name });
    window.location.href = '/dashboard/registration/class';
  }

  if (done) return (
    <AuthShell title="School registered!" subtitle="Step 1 of 3 is complete." wide>
      <div className="flex items-start gap-3 rounded-2xl border border-gold/40 bg-[rgb(var(--field))] p-4">
        <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-gold" />
        <div className="text-sm">
          <p className="font-display text-lg font-bold text-navy">{done.name}</p>
          <p className="mt-1 text-slate-600">School Code: <b className="text-ivory">{done.school_code}</b> &nbsp;·&nbsp; Username: <b className="text-ivory">{done.username}</b></p>
        </div>
      </div>
      {done.needs_verification && (
        <div className="mt-4 flex items-start gap-3 text-sm text-slate-600"><MailCheck className="mt-0.5 h-5 w-5 shrink-0 text-gold" />
          <p>We sent a verification link to <b className="text-ivory">{done.email}</b>. Open it, then log in with your school code or username to continue with <b>Register Your Class</b>.</p></div>
      )}
      <div className="mt-6"><StepThread percent={33} steps={[{ label: 'Register School', hint: 'Completed', state: 'done' }, { label: 'Register Class', hint: 'Next step', state: 'current' }, { label: 'Register Students', hint: 'After classes', state: 'locked' }]} /></div>
      {top && <p role="alert" className="mt-3 text-sm text-red-600">{top}</p>}
      <div className="mt-6 flex flex-wrap gap-3">
        {done.session ? <button className="btn btn-primary" onClick={continueToStep2} disabled={busy}>{busy ? 'Opening…' : 'Continue: Register Your Class'}</button>
          : <Link className="btn btn-primary" href="/login">Go to login</Link>}
        <Link className="btn btn-ghost" href="/">Back to home</Link>
      </div>
    </AuthShell>
  );

  return (
    <AuthShell title="Register Your School" subtitle="Step 1 of 3 · School → Classes → Students. Your school gets its own private space." wide>
      <form ref={formRef} onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
        <FormField id="school_name" label="School Name" required error={errs.school_name} className="sm:col-span-2"><input id="school_name" className="input" value={f.school_name} onChange={set('school_name')} maxLength={150} autoComplete="organization" aria-invalid={!!errs.school_name} /></FormField>
        <FormField id="principal_name" label="Principal Name" required error={errs.principal_name}><input id="principal_name" className="input" value={f.principal_name} onChange={set('principal_name')} maxLength={120} autoComplete="name" /></FormField>
        <FormField id="email" label="School Email" required error={errs.email} hint="This is also your login email."><input id="email" type="email" inputMode="email" className="input" value={f.email} onChange={set('email')} autoComplete="email" /></FormField>
        <FormField id="phone" label="School Contact Number" required error={errs.phone}><input id="phone" type="tel" inputMode="tel" className="input" value={f.phone} onChange={set('phone')} placeholder="0300-1234567" autoComplete="tel" /></FormField>
        <FormField id="city" label="City" error={errs.city} hint="Optional. Shown on the login page."><input id="city" className="input" value={f.city} onChange={set('city')} maxLength={80} /></FormField>
        <FormField id="address" label="School Address" required error={errs.address} className="sm:col-span-2"><textarea id="address" rows={2} className="input" value={f.address} onChange={set('address')} maxLength={250} autoComplete="street-address" /></FormField>
        <FormField id="username" label="School Username" required error={errs.username} hint={uname === 'idle' ? '3–30 characters: lowercase letters, numbers, dot, dash or underscore.' : undefined} className="sm:col-span-2">
          <div className="relative"><input id="username" className="input !pr-28" value={f.username} onChange={(e) => { setF({ ...f, username: e.target.value.toLowerCase() }); setErrs({ ...errs, username: '' }); }} maxLength={30} autoCapitalize="none" autoComplete="username" spellCheck={false} />
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold" aria-live="polite">
              {uname === 'checking' && <span className="inline-flex items-center gap-1 text-slate-500"><Loader2 className="h-3.5 w-3.5 animate-spin" />Checking</span>}
              {uname === 'free' && <span className="text-emerald-600">Available</span>}{uname === 'taken' && <span className="text-red-600">Taken</span>}</span></div>
        </FormField>
        <div className="sm:col-span-2" data-field="logo">
          <span className="label">School Logo <span className="text-gold">*</span></span>
          <PhotoPicker id="logo" file={logo} maxBytes={LOGO_MAX_BYTES} label="Choose school logo" error={errs.logo} onChange={(file, err) => { setLogo(file); setErrs({ ...errs, logo: err || '' }); }} />
          {errs.logo && <p role="alert" className="mt-1 text-xs font-medium text-red-600">{errs.logo}</p>}
        </div>
        <div data-field="password"><PasswordField label="Password *" value={f.password} onChange={(v) => { setF({ ...f, password: v }); setErrs({ ...errs, password: '' }); }} ctx={{ email: f.email, name: f.school_name }} />{errs.password && <p role="alert" className="mt-1 text-xs font-medium text-red-600">{errs.password}</p>}</div>
        <FormField id="confirm" label="Confirm Password" required error={errs.confirm}><input id="confirm" type="password" className="input" value={f.confirm} onChange={set('confirm')} autoComplete="new-password" /></FormField>
        {top && <p role="alert" className="rounded-xl border border-red-400/50 bg-red-500/10 px-3 py-2 text-sm font-medium text-red-600 sm:col-span-2">{top}</p>}
        <button className="btn btn-primary sm:col-span-2" disabled={busy}>{busy ? 'Registering your school…' : 'Register Your School'}</button>
        <p className="text-sm sm:col-span-2">Already registered? <Link className="text-royal" href="/login">Log in</Link></p>
      </form>
    </AuthShell>
  );
}
