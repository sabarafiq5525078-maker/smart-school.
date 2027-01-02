'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useApp } from '@/components/AppContext';
import PasswordField from '@/components/PasswordField';

export default function PlatformPage() {
  const { profile } = useApp();
  const [schools, setSchools] = useState<any[]>([]); const [plans, setPlans] = useState<any[]>([]); const [msg, setMsg] = useState('');
  const load = () => { supabase.from('schools').select('id,name,city,email,student_count,plan_code,plan_expires_at,payment_status,created_at,school_code,is_active').order('created_at', { ascending: false }).then(({ data }) => setSchools(data || [])); supabase.from('plans').select('code,name').then(({ data }) => setPlans(data || [])); };
  useEffect(() => { if (profile.role === 'super_admin') load(); }, [profile]);
  const [nf, setNf] = useState<any>({ school_type: 'High', password: '', confirm: '' }); const [adding, setAdding] = useState(false); const [made, setMade] = useState<any>(null); const [open, setOpen] = useState(false);
  if (profile.role !== 'super_admin') return <div className="card">Access denied.</div>;
  const setN = (k: string) => (e: any) => setNf({ ...nf, [k]: e.target.value });
  async function addSchool(e: React.FormEvent) {
    e.preventDefault(); setAdding(true); setMsg('');
    const { data: { session } } = await supabase.auth.getSession();
    const r = await fetch('/api/schools', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token}` }, body: JSON.stringify(nf) });
    const j = await r.json().catch(() => ({})); setAdding(false);
    if (!r.ok) return setMsg(j.error || 'School nahi ban saka.');
    setMade(j); setNf({ school_type: 'High', password: '', confirm: '' }); load();
  }
  async function setActive(s: any, active: boolean) {
    if (!active && !confirm(`${s.name} ko suspend karein? Is ke tamam users foran logout aur login band ho jayenge (data mehfooz rahega).`)) return;
    const { error } = await supabase.rpc('admin_set_school_active', { p_school: s.id, p_active: active });
    setMsg(error ? error.message : `${s.name}: ${active ? 'active' : 'suspended'}.`); load();
  }

  async function setPlan(s: any, plan: string, days: number, status: string) {
    const expires = new Date(Date.now() + days * 864e5).toISOString();
    const { error } = await supabase.rpc('admin_set_plan', { p_school: s.id, p_plan: plan, p_expires: expires, p_status: status });
    setMsg(error ? error.message : `${s.name}: plan update ho gaya.`); load();
  }
  return (
    <div className="space-y-4">
      <div><h1 className="text-2xl font-extrabold text-navy">Platform – Schools</h1><p className="text-sm text-slate-500">Sirf school ki basic info aur subscription nazar aati hai. Students, fees waghera ka private data super admin ko bhi nazar nahi aata.</p></div>
      {msg && <p className="rounded-lg bg-slate-100 p-3 text-sm">{msg}</p>}
      <div className="card"><div className="flex items-center justify-between"><h2 className="font-bold text-navy">Naya school add karein</h2><button className="btn btn-ghost" onClick={() => { setOpen(!open); setMade(null); }}>{open ? 'Band' : '+ Add school'}</button></div>
        {open && (made ? <div className="mt-3 space-y-2 text-sm"><p className="rounded-lg bg-emerald-50 p-3 text-emerald-700">School ban gaya: <b>{made.name}</b></p><p>School Code: <b className="font-mono">{made.school_code}</b><br />Owner login: <b>{made.owner_email}</b><br /><span className="text-xs text-slate-500">Password yahan dobara nahi dikhaya jata. Owner ko mehfooz tareeqe se dein; wo login ke baad Security page se badal sakta hai.</span></p></div>
        : <form onSubmit={addSchool} className="mt-3 grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2"><label className="label">School Name *</label><input className="input" required value={nf.school_name || ''} onChange={setN('school_name')} /></div>
          <div><label className="label">Owner / Admin Name</label><input className="input" value={nf.owner_name || ''} onChange={setN('owner_name')} /></div>
          <div><label className="label">Admin Email *</label><input className="input" type="email" required value={nf.email || ''} onChange={setN('email')} /></div>
          <PasswordField label="Strong Password *" value={nf.password} onChange={(v) => setNf({ ...nf, password: v })} ctx={{ email: nf.email, name: nf.school_name }} generate />
          <div><label className="label">Confirm Password *</label><input className="input" type="password" required autoComplete="new-password" value={nf.confirm} onChange={setN('confirm')} /></div>
          <div><label className="label">Phone</label><input className="input" value={nf.phone || ''} onChange={setN('phone')} /></div>
          <div><label className="label">City</label><input className="input" value={nf.city || ''} onChange={setN('city')} /></div>
          <div className="sm:col-span-2"><label className="label">Address</label><input className="input" value={nf.address || ''} onChange={setN('address')} /></div>
          <button className="btn btn-primary sm:col-span-2" disabled={adding}>{adding ? 'Ban raha hai…' : 'Create school'}</button></form>)}</div>
      <div className="card overflow-x-auto !p-0"><table className="w-full"><thead><tr>{['School', 'Code', 'City', 'Plan', 'Expires', 'Status', 'Activate plan'].map((h) => <th key={h} className="th">{h}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">
        {schools.map((s) => <tr key={s.id}><td className="td"><b>{s.name}</b><div className="text-xs text-slate-400">{s.email}</div></td><td className="td font-mono text-xs">{s.school_code}</td><td className="td">{s.city}</td><td className="td">{s.plan_code}</td><td className="td">{new Date(s.plan_expires_at).toLocaleDateString()}</td><td className="td">{s.payment_status}<div><button className={`text-xs underline ${s.is_active ? 'text-red-600' : 'text-emerald-600'}`} onClick={() => setActive(s, !s.is_active)}>{s.is_active ? 'Suspend' : 'Activate school'}</button></div></td>
          <td className="td"><div className="flex gap-2"><select id={`p-${s.id}`} className="input !w-auto !py-1.5" defaultValue={s.plan_code}>{plans.map((p) => <option key={p.code} value={p.code}>{p.name}</option>)}</select>
            <button className="btn btn-primary !py-1.5" onClick={() => setPlan(s, (document.getElementById(`p-${s.id}`) as HTMLSelectElement).value, 30, 'paid')}>+30 days (paid)</button>
            <button className="btn btn-ghost !py-1.5" onClick={() => setPlan(s, (document.getElementById(`p-${s.id}`) as HTMLSelectElement).value, 365, 'paid')}>+1 year</button></div></td></tr>)}
      </tbody></table>{schools.length === 0 && <p className="p-6 text-center text-sm text-slate-500">Abhi koi school registered nahi.</p>}</div>
    </div>
  );
}
