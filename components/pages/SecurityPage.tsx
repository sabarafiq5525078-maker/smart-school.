'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useApp } from '@/components/AppContext';
import PasswordField from '@/components/PasswordField';
import { checkPassword } from '@/lib/password';
import { secureSignOut } from '@/lib/session';

export default function SecurityPage() {
  const { profile, school } = useApp(); const isMgr = ['school_owner', 'administrator'].includes(profile?.role); const isAdmin = isMgr || profile?.role === 'principal';
  const [fails, setFails] = useState<any[]>([]); const [mins, setMins] = useState<number>(school?.session_timeout_minutes || 30); const [listed, setListed] = useState<boolean>(school?.listed_publicly ?? true); const [unlockEmail, setUnlockEmail] = useState('');
  const [events, setEvents] = useState<any[]>([]); const [factors, setFactors] = useState<any[]>([]);
  const [enroll, setEnroll] = useState<any>(null); const [code, setCode] = useState(''); const [msg, setMsg] = useState(''); const [pw, setPw] = useState('');

  const load = async () => {
    const { data } = await supabase.from('login_events').select('created_at,user_agent').order('created_at', { ascending: false }).limit(10); setEvents(data || []);
    const f = await supabase.auth.mfa.listFactors(); setFactors(f.data?.totp || []);
    if (isAdmin) { const r = await supabase.rpc('school_login_failures'); setFails(r.data || []); }
  };
  useEffect(() => { load(); }, []);

  async function start() {
    const { data, error } = await supabase.auth.mfa.enroll({ factorType: 'totp' });
    if (error) return setMsg(error.message); setEnroll(data);
  }
  async function confirm() {
    const ch = await supabase.auth.mfa.challenge({ factorId: enroll.id }); if (ch.error) return setMsg(ch.error.message);
    const v = await supabase.auth.mfa.verify({ factorId: enroll.id, challengeId: ch.data.id, code });
    if (v.error) return setMsg('Code ghalat hai.'); setEnroll(null); setCode(''); setMsg('Two-factor authentication on ho gayi.'); load();
  }
  async function remove(id: string) { const { error } = await supabase.auth.mfa.unenroll({ factorId: id }); setMsg(error ? error.message : '2FA band ho gayi.'); load(); }
  async function changePw(e: React.FormEvent) {
    e.preventDefault(); const pr = checkPassword(pw); if (pr.length) return setMsg(pr.join(' '));
    const { error } = await supabase.auth.updateUser({ password: pw }); setPw('');
    if (error) return setMsg(error.message);
    setMsg('Password badal gaya. Security ke liye sab devices se logout ho raha hai…'); setTimeout(() => secureSignOut('/login'), 1500);
  }
  const rpc = async (fn: string, args: any, ok: string) => { const { error } = await supabase.rpc(fn, args); setMsg(error ? error.message : ok); load(); };

  return (
    <div className="max-w-2xl space-y-4">
      <h1 className="text-2xl font-extrabold text-navy">Security</h1>
      {msg && <p className="rounded-lg bg-slate-100 p-3 text-sm">{msg}</p>}
      <div className="card space-y-3"><h2 className="font-bold text-navy">Two-factor authentication (optional)</h2>
        {factors.filter((f) => f.status === 'verified').map((f) => <div key={f.id} className="flex items-center justify-between text-sm"><span>Authenticator app: <b className="text-emerald-600">ON</b></span><button className="btn btn-danger" onClick={() => remove(f.id)}>Turn off</button></div>)}
        {!factors.some((f) => f.status === 'verified') && !enroll && <button className="btn btn-primary" onClick={start}>Enable 2FA</button>}
        {enroll && <div className="space-y-3 text-sm"><p>Google Authenticator / Authy se yeh QR scan karein, phir 6 digit code likhein:</p><img src={enroll.totp.qr_code} alt="2FA QR" className="h-44 w-44" /><code className="block break-all text-xs">{enroll.totp.secret}</code>
          <div className="flex gap-2"><input className="input !w-40" value={code} onChange={(e) => setCode(e.target.value)} maxLength={6} placeholder="123456" /><button className="btn btn-primary" onClick={confirm}>Verify</button></div></div>}
      </div>
      <form onSubmit={changePw} className="card space-y-3"><h2 className="font-bold text-navy">Password badlein</h2><PasswordField label="New password" value={pw} onChange={setPw} generate /><button className="btn btn-primary">Change password</button></form>
      <div className="card flex flex-wrap items-center justify-between gap-2"><div><h2 className="font-bold text-navy">Sab devices se logout</h2><p className="text-xs text-slate-500">Agar kisi aur device par login reh gaya ho to yahan se sab sessions band karein.</p></div><button className="btn btn-danger" onClick={() => secureSignOut('/login')}>Logout everywhere</button></div>
      {isMgr && <div className="card space-y-3"><h2 className="font-bold text-navy">School session settings</h2>
        <div className="flex flex-wrap items-end gap-2"><div><label className="label">Auto-logout (minutes, 5–480)</label><input className="input !w-32" type="number" min={5} max={480} value={mins} onChange={(e) => setMins(Number(e.target.value))} /></div><button className="btn btn-primary" onClick={() => rpc('set_session_timeout', { p_minutes: mins }, 'Session timeout save ho gaya (agle login se lagu).')}>Save</button></div>
        {profile.role === 'school_owner' && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={listed} onChange={(e) => { setListed(e.target.checked); rpc('set_school_listing', { p_listed: e.target.checked }, e.target.checked ? 'School ab login page ki list mein nazar aayega.' : 'School list se hat gaya; sirf School Code se khulega.'); }} />Mera school login page ki public list mein dikhayein <span className="text-xs text-slate-500">(School Code: <b>{school?.school_code}</b>)</span></label>}</div>}
      {isAdmin && <div className="card space-y-3"><h2 className="font-bold text-navy">Login attempts (aap ka school)</h2>
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); rpc('unlock_user', { p_email: unlockEmail }, 'User unlock ho gaya.'); setUnlockEmail(''); }}><input className="input" type="email" required placeholder="Locked user ki email" value={unlockEmail} onChange={(e) => setUnlockEmail(e.target.value)} /><button className="btn btn-ghost">Unlock</button></form>
        {fails.length ? fails.map((a, i) => <div key={i} className="flex justify-between gap-3 border-b border-slate-100 py-1.5 text-xs last:border-0"><span>{new Date(a.created_at).toLocaleString()}</span><span className="truncate">{a.email}</span><b className={a.success ? 'text-emerald-600' : 'text-red-600'}>{a.success ? 'OK' : a.reason}</b></div>) : <p className="text-sm text-slate-400">Koi record nahi.</p>}</div>}
      <div className="card"><h2 className="mb-2 font-bold text-navy">Recent login activity</h2>{events.length ? events.map((e, i) => <div key={i} className="flex justify-between gap-3 border-b border-slate-100 py-2 text-xs last:border-0"><span>{new Date(e.created_at).toLocaleString()}</span><span className="truncate text-slate-500">{e.user_agent}</span></div>) : <p className="text-sm text-slate-400">Koi activity nahi.</p>}</div>
    </div>
  );
}
