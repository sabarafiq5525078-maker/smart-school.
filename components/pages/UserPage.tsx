'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useApp } from '@/components/AppContext';

const ROLES = ['administrator', 'principal', 'accountant', 'teacher', 'parent', 'student'];

export default function UsersPage() {
  const { profile } = useApp();
  const [users, setUsers] = useState<any[]>([]); const [f, setF] = useState<any>({ role: 'teacher' }); const [msg, setMsg] = useState(''); const [busy, setBusy] = useState(false);
  const load = () => supabase.from('profiles').select('id,full_name,role,created_at').order('created_at', { ascending: false }).then(({ data }) => setUsers(data || []));
  useEffect(() => { load(); }, []);

  async function create(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setMsg('');
    const { data } = await supabase.auth.getSession();
    const r = await fetch('/api/users', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session?.access_token}` }, body: JSON.stringify(f) });
    const j = await r.json(); setBusy(false);
    if (!r.ok) return setMsg(j.error || 'Error');
    setMsg(`User ban gaya: ${f.email}. Unhein email aur password de dein.`); setF({ role: 'teacher' }); load();
  }
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value });
  return (
    <div className="space-y-4">
      <div><h1 className="text-2xl font-extrabold text-navy">Users & Roles</h1><p className="text-sm text-slate-500">Apne school ke teachers, accountant, parents aur students ke login accounts banayein. Phir Students/Teachers ke form mein unka account link karein.</p></div>
      <form onSubmit={create} className="card grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div><label className="label">Full name</label><input className="input" required onChange={set('full_name')} value={f.full_name || ''} /></div>
        <div><label className="label">Email</label><input className="input" type="email" required onChange={set('email')} value={f.email || ''} /></div>
        <div><label className="label">Temporary password</label><input className="input" type="text" minLength={10} required onChange={set('password')} value={f.password || ''} /></div>
        <div><label className="label">Role</label><select className="input" value={f.role} onChange={set('role')}>{ROLES.map((r) => <option key={r}>{r}</option>)}</select></div>
        <button className="btn btn-primary self-end" disabled={busy}>Create user</button>
        {msg && <p className="text-sm sm:col-span-2 lg:col-span-5">{msg}</p>}
      </form>
      <div className="card overflow-x-auto !p-0"><table className="w-full"><thead><tr><th className="th">Name</th><th className="th">Role</th><th className="th">Created</th></tr></thead><tbody className="divide-y divide-slate-100">{users.map((u) => <tr key={u.id}><td className="td">{u.full_name}{u.id === profile.id && ' (you)'}</td><td className="td">{u.role}</td><td className="td">{new Date(u.created_at).toLocaleDateString()}</td></tr>)}</tbody></table></div>
    </div>
  );
}
