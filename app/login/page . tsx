'use client';
import Link from 'next/link';
import { Suspense, useEffect, useMemo, useState } from 'react';
import { ArrowRight, Eye, EyeOff, KeyRound, Search, ShieldCheck } from 'lucide-react';
import AuthShell from '@/components/AuthShell';
import SchoolLogo from '@/components/SchoolLogo';
import { supabase, supabaseConfigured } from '@/lib/supabase';
import { secureSignOut, setSelectedSchool } from '@/lib/session';

type Sch = { school_code: string; name: string; city?: string | null; school_type?: string | null; logo_path?: string | null };
const REASONS: Record<string, string> = {
  idle: 'Security ke liye aap ko logout kar diya gaya (kuch der koi activity nahi thi). Dobara login karein.',
  inactive: 'Is school ka account abhi band hai. Platform admin se rabta karein.',
  mismatch: 'Aap ka account is school ka nahi tha, is liye logout kar diya gaya.',
};
const initials = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();

function LoginInner() {
  const [schools, setSchools] = useState<Sch[] | null>(null);
  const [school, setSchool] = useState<Sch | null>(null); const [platform, setPlatform] = useState(false);
  const [q, setQ] = useState(''); const [code, setCode] = useState('');
  const [email, setEmail] = useState(''); const [password, setPassword] = useState(''); const [show, setShow] = useState(false);
  const [err, setErr] = useState(''); const [info, setInfo] = useState(''); const [busy, setBusy] = useState(false);
  const [factorId, setFactorId] = useState(''); const [mfa, setMfa] = useState('');
  const [current, setCurrent] = useState<{ name: string } | null>(null);

  const next = () => { const n = new URLSearchParams(window.location.search).get('next') || ''; return n.startsWith('/') && !n.startsWith('//') && !n.includes('\\') ? n : '/dashboard'; };

  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const r = sp.get('reason'); if (r && REASONS[r]) setInfo(REASONS[r]);
    if (!supabaseConfigured) return setErr('Website Supabase se connect nahi: Netlify mein NEXT_PUBLIC_SUPABASE_URL aur NEXT_PUBLIC_SUPABASE_ANON_KEY set karke dobara deploy karein.');
    (async () => {
      // Pehle se login ho to dashboard dikhayein; doosra school kholne ke liye pehle logout zaroori
      const { data: s } = await supabase.auth.getSession();
      if (s.session) {
        const { data: p } = await supabase.from('profiles').select('school_id, role').eq('id', s.session.user.id).maybeSingle();
        const { data: sc } = p?.school_id ? await supabase.from('schools').select('name').eq('id', p.school_id).maybeSingle() : { data: null };
        setCurrent({ name: sc?.name || 'Platform admin' }); return;
      }
      const { data } = await supabase.rpc('public_schools'); setSchools((data as Sch[]) || []);
      const c = (sp.get('school') || '').trim();
      if (c) { const { data: one } = await supabase.rpc('public_school_by_code', { p_code: c }); if (one?.[0]) setSchool(one[0]); }
    })().catch(() => setSchools([]));
  }, []);

  const list = useMemo(() => (schools || []).filter((s) => `${s.name} ${s.city || ''} ${s.school_code}`.toLowerCase().includes(q.toLowerCase())), [schools, q]);

  async function openByCode(e: React.FormEvent) {
    e.preventDefault(); setErr('');
    const { data } = await supabase.rpc('public_school_by_code', { p_code: code });
    if (data?.[0]) { setSchool(data[0]); setCode(''); } else setErr('Is School Code ka koi school nahi mila.');
  }
  const back = () => { setSchool(null); setPlatform(false); setEmail(''); setPassword(''); setErr(''); setFactorId(''); setMfa(''); };

  async function finish(name: string, codeSel: string) {
    try { await supabase.rpc('log_login', { ua: navigator.userAgent }); } catch {}
    if (codeSel) setSelectedSchool({ code: codeSel, name });
    window.location.href = next();
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setErr(''); setBusy(true);
    try {
      const res = await fetch('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ school_code: school?.school_code, platform, email, password }) });
      const j = await res.json().catch(() => ({}));
      setPassword('');
      if (!res.ok) { setErr(j.error || 'Login nahi ho saka.'); setBusy(false); return; }
      const { error } = await supabase.auth.setSession({ access_token: j.access_token, refresh_token: j.refresh_token });
      if (error) { setErr('Session shuru nahi ho saka. Dobara try karein.'); setBusy(false); return; }
      const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (aal && aal.nextLevel === 'aal2' && aal.currentLevel !== 'aal2') {
        const { data: f } = await supabase.auth.mfa.listFactors(); setFactorId(f?.totp?.[0]?.id || ''); setBusy(false); return;
      }
      await finish(j.school?.name || '', j.school?.code || '');
    } catch (ex: any) { setErr(`Connection error: ${ex?.message || ex}`); setBusy(false); }
  }
  async function verify(e: React.FormEvent) {
    e.preventDefault(); setErr(''); setBusy(true);
    const ch = await supabase.auth.mfa.challenge({ factorId }); if (ch.error) { setBusy(false); return setErr(ch.error.message); }
    const v = await supabase.auth.mfa.verify({ factorId, challengeId: ch.data.id, code: mfa }); if (v.error) { setBusy(false); return setErr('Code ghalat hai.'); }
    await finish(school?.name || '', school?.school_code || '');
  }

  // --- Already logged in ---
  if (current) return (
    <AuthShell title="Aap login hain" subtitle={`Abhi ${current.name} ka session khula hai.`}>
      <div className="space-y-3">
        <Link href="/dashboard" className="btn btn-primary w-full">Dashboard kholein</Link>
        <button className="btn btn-ghost w-full" onClick={() => secureSignOut('/login')}>Logout karke doosra school chunein</button>
        <p className="text-xs text-slate-500">Doosre school mein jaane ke liye pehle logout zaroori hai; us ka password alag se manga jayega.</p>
      </div>
    </AuthShell>
  );

  // --- Step 2: credentials ---
  if (school || platform) return (
    <AuthShell icon={!platform && school?.logo_path ? <SchoolLogo path={school.logo_path} name={school.name} size={64} /> : undefined} title={factorId ? 'Two-factor code' : platform ? 'Platform Admin Login' : school!.name} subtitle={factorId ? 'Apni authenticator app ka 6 digit code likhein.' : platform ? 'Sirf Smart School platform owner ke liye.' : `School Code: ${school!.school_code}${school!.city ? ' · ' + school!.city : ''}`}>
      {factorId ? (
        <form onSubmit={verify} className="space-y-4">
          <input className="input text-center text-xl tracking-widest" inputMode="numeric" maxLength={6} value={mfa} onChange={(e) => setMfa(e.target.value)} placeholder="000000" required autoFocus />
          {err && <p className="text-sm text-red-600" role="alert">{err}</p>}
          <button className="btn btn-primary w-full" disabled={busy}>{busy ? 'Verifying…' : 'Verify'}</button>
        </form>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <div className="flex items-center gap-3 rounded-xl bg-mint p-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-soft to-royal font-bold text-white">{platform ? <ShieldCheck className="h-5 w-5" /> : initials(school!.name)}</span>
            <div className="min-w-0 text-sm"><div className="truncate font-bold text-navy">{platform ? 'Smart School Platform' : school!.name}</div><div className="text-xs text-slate-500">Sirf isi school ka password chalega</div></div>
          </div>
          <div><label className="label">Email or School Username</label><input className="input" type={platform ? 'email' : 'text'} inputMode="email" autoCapitalize="none" spellCheck={false} value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="username" autoFocus /></div>
          <div><label className="label">Password</label>
            <div className="relative"><input className="input !pr-10" type={show ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" />
              <button type="button" aria-label="Show or hide password" onClick={() => setShow(!show)} className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-500">{show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button></div></div>
          {err && <p className="rounded-lg bg-red-50 p-2.5 text-sm text-red-600" role="alert">{err}</p>}
          <button className="btn btn-primary w-full" disabled={busy}>{busy ? 'Signing in…' : 'Login'}</button>
          <div className="flex justify-between text-sm"><button type="button" onClick={back} className="text-royal">← Doosra school</button><Link className="text-royal" href="/forgot">Password bhool gaye?</Link></div>
        </form>
      )}
    </AuthShell>
  );

  // --- Step 1: choose school ---
  return (
    <AuthShell title="Apna school chunein" subtitle="Har school ka login aur data bilkul alag hai." wide>
      {info && <p className="mb-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-800" role="status">{info}</p>}
      {err && <p className="mb-4 text-sm text-red-600" role="alert">{err}</p>}
      {(schools?.length ?? 0) > 6 && <div className="relative mb-3"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input className="input !pl-9" placeholder="School ka naam ya shehar…" value={q} onChange={(e) => setQ(e.target.value)} /></div>}
      {schools === null ? <div className="grid gap-3 sm:grid-cols-2">{[0, 1, 2, 3].map((i) => <div key={i} className="h-20 animate-pulse rounded-2xl bg-slate-100" />)}</div>
        : list.length === 0 ? <p className="rounded-xl bg-slate-50 p-4 text-center text-sm text-slate-500">{schools.length ? 'Koi school nahi mila.' : 'Abhi koi school listed nahi. Neeche School Code se dhoondein ya school register karein.'}</p>
        : <div className="grid gap-3 sm:grid-cols-2">{list.map((s) => (
          <button key={s.school_code} onClick={() => { setSchool(s); setErr(''); }} className="cc-box group flex w-full min-w-0 items-center gap-3 rounded-2xl border border-mint-200 p-3.5 text-left">
            {s.logo_path ? <SchoolLogo path={s.logo_path} name={s.name} size={48} /> : <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-soft to-royal font-bold text-white">{initials(s.name)}</span>}
            <span className="min-w-0 flex-1"><span className="block truncate font-bold text-navy">{s.name}</span><span className="block truncate text-xs text-slate-500">{[s.city, s.school_type].filter(Boolean).join(' · ') || s.school_code}</span></span>
            <ArrowRight className="h-4 w-4 text-slate-300 transition group-hover:text-royal" />
          </button>))}</div>}
      <form onSubmit={openByCode} className="mt-5 flex gap-2"><div className="relative min-w-0 flex-1"><KeyRound className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input className="input !pl-9" placeholder="School Code or Username (e.g. SS-A1B2C3)" value={code} onChange={(e) => setCode(e.target.value)} required /></div><button className="btn btn-ghost">Open</button></form>
      <div className="mt-5 flex flex-wrap justify-between gap-2 border-t border-slate-100 pt-4 text-sm"><Link className="text-royal" href="/register">Register Your School</Link><button className="text-slate-500 hover:text-royal" onClick={() => setPlatform(true)}>Platform admin login</button></div>
    </AuthShell>
  );
}
export default function Login() { return <Suspense fallback={null}><LoginInner /></Suspense>; }
