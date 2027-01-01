'use client';
import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useApp } from '@/components/AppContext';
import SchoolLogo from '@/components/SchoolLogo';
import { checkLogoFile, removeLogoFile, uploadSchoolLogo } from '@/lib/logo';

const BACKUP_TABLES = ['classes','subjects','students','teachers','teacher_classes','attendance','attendance_sessions','attendance_corrections','school_holidays','student_requests','teacher_attendance','fees','payments','exams','exam_schedule','question_papers','results','timetable','notices','events','library_books','library_issues','transport_vehicles','inventory_items','staff_leaves','payroll','complaints','visitors','admissions','documents','meetings','emergency_contacts','parent_messages','notifications'];

export default function SettingsPage() {
  const { school, refreshSchool } = useApp();
  const [lb, setLb] = useState(false); const [lmsg, setLmsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [f, setF] = useState<any>({ name: school?.name, phone: school?.phone, address: school?.address, city: school?.city, school_type: school?.school_type, student_count: school?.student_count });
  const [msg, setMsg] = useState(''); const [busy, setBusy] = useState(false);
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value });

  async function save(e: React.FormEvent) {
    e.preventDefault(); setBusy(true);
    const { error } = await supabase.from('schools').update({ ...f, student_count: f.student_count ? Number(f.student_count) : null }).eq('id', school.id);
    setBusy(false); setMsg(error ? error.message : 'Settings save ho gayin.');
  }
  const [bk, setBk] = useState('');
  async function backup() {
    setBk('Backup ban raha hai…'); const out: any = { school: school.name, school_id: school.id, created_at: new Date().toISOString(), tables: {} };
    for (const t of BACKUP_TABLES) {
      const rows: any[] = []; let from = 0;
      while (true) {
        const { data, error } = await supabase.from(t).select('*').order('id').range(from, from + 999);
        if (error) { out.tables[t] = { error: error.message }; break; }
        rows.push(...(data || [])); if (!data || data.length < 1000) break; from += 1000;
      }
      if (!out.tables[t]) out.tables[t] = rows;
      setBk(`Backup ban raha hai… ${t}`);
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(out, null, 2)], { type: 'application/json' }));
    a.download = `smart-school-backup-${new Date().toISOString().slice(0, 10)}.json`; a.click(); URL.revokeObjectURL(a.href);
    setBk('Backup download ho gaya. Is file ko computer aur Google Drive dono par rakhein.');
  }
  // School logo: public bucket mein save (login page par bhi nazar aata hai); purana logo/file hata di jati hai.
  async function logo(file: File) {
    setLmsg(null); const bad = await checkLogoFile(file); if (bad) return setLmsg({ ok: false, t: bad });
    setLb(true); let path = '';
    try {
      path = await uploadSchoolLogo(school.school_code, file);
      const { error } = await supabase.from('schools').update({ logo_path: path }).eq('id', school.id); if (error) throw error;
      await removeLogoFile(school.logo_path); await refreshSchool?.();
      setLmsg({ ok: true, t: 'Logo save ho gaya. Ab yeh dashboard, login page, footer aur printed documents mein nazar aayega.' });
    } catch (e: any) { if (path) await removeLogoFile(path); setLmsg({ ok: false, t: e.message || String(e) }); }
    setLb(false);
  }
  async function dropLogo() {
    if (!school.logo_path || !window.confirm('School logo hata dein?')) return; setLb(true); setLmsg(null);
    const { error } = await supabase.from('schools').update({ logo_path: null }).eq('id', school.id);
    if (error) setLmsg({ ok: false, t: error.message }); else { await removeLogoFile(school.logo_path); await refreshSchool?.(); setLmsg({ ok: true, t: 'Logo hata diya gaya.' }); }
    setLb(false);
  }
  return (
    <div className="max-w-2xl space-y-4">
      <h1 className="text-2xl font-extrabold text-navy">School Settings</h1>
      <div className="card text-sm"><b className="text-navy">School ID (Tenant ID):</b> <code className="break-all">{school?.id}</code><br /><b className="text-navy">Plan:</b> {school?.plan_code} · expires {new Date(school?.plan_expires_at).toLocaleDateString()} · payment: {school?.payment_status}<br /><span className="text-xs text-slate-500">Plan upgrade ke liye platform admin se rabta karein (online payment gateway abhi configure nahi).</span></div>
      <div className="card space-y-2"><h2 className="font-bold text-navy">Data Backup</h2>
        <p className="text-sm text-slate-600">Apne school ka saara data (students, fees, attendance, results waghera) ek file mein download karein. Hafte mein ek dafa karein aur file kam az kam do jagah rakhein. Photos aur documents is mein shamil nahi (woh Supabase Storage mein hain).</p>
        <button type="button" className="btn btn-primary" onClick={backup}>Download full backup</button>{bk && <p className="text-sm">{bk}</p>}</div>
      <div className="card flex flex-wrap items-center gap-4"><SchoolLogo path={school?.logo_path} name={school?.name} size={96} rounded="rounded-2xl" />
        <div className="min-w-[220px] flex-1 space-y-2"><h2 className="font-bold text-navy">School Logo</h2>
          <p className="text-xs text-slate-500">PNG, JPG ya WEBP (max 2MB, kam az kam 128×128; behtar 512×512). Logo apni asli shakal mein dikhta hai – kheencha ya cut nahi hota.</p>
          <div className="flex flex-wrap gap-2"><label className={`btn btn-primary cursor-pointer ${lb ? 'pointer-events-none opacity-60' : ''}`}>{lb ? 'Uploading…' : school?.logo_path ? 'Replace logo' : 'Upload logo'}<input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" disabled={lb} onChange={(e) => { const f = e.target.files?.[0]; if (f) logo(f); e.target.value = ''; }} /></label>
            {school?.logo_path && <button type="button" className="btn btn-danger" disabled={lb} onClick={dropLogo}>Remove</button>}</div>
          {lmsg && <p className={`text-sm ${lmsg.ok ? 'text-emerald-600' : 'text-red-600'}`} role="status">{lmsg.t}</p>}</div></div>
      <form onSubmit={save} className="card grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2"><label className="label">School Name</label><input className="input" value={f.name || ''} onChange={set('name')} required /></div>
        <div><label className="label">Phone</label><input className="input" value={f.phone || ''} onChange={set('phone')} /></div>
        <div><label className="label">City</label><input className="input" value={f.city || ''} onChange={set('city')} /></div>
        <div className="sm:col-span-2"><label className="label">Address</label><input className="input" value={f.address || ''} onChange={set('address')} /></div>
        <div><label className="label">School Type</label><input className="input" value={f.school_type || ''} onChange={set('school_type')} /></div>
        <div><label className="label">Number of Students</label><input className="input" type="number" value={f.student_count || ''} onChange={set('student_count')} /></div>
        {msg && <p className="text-sm sm:col-span-2">{msg}</p>}
        <button className="btn btn-primary sm:col-span-2" disabled={busy}>Save settings</button>
      </form>
    </div>
  );
}
