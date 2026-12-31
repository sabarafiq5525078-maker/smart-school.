'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AlertTriangle, CalendarCheck, CheckCircle2 } from 'lucide-react';
import { useApp } from '@/components/AppContext';
import { ADMIN } from '@/lib/modules';
import { className, pct, rpc, todayPK, useTodayDate } from '@/lib/attendance';

function useSummary() {
  const { profile } = useApp(); const today = useTodayDate(); const [s, setS] = useState<any>(null);
  const on = ADMIN.includes(profile.role) || profile.role === 'teacher';
  useEffect(() => {
    if (!on) return; let alive = true;
    const go = () => rpc('attendance_day_summary', { p_date: today }).then((r) => alive && setS(r)).catch(() => {});
    go(); const i = setInterval(go, 120000); return () => { alive = false; clearInterval(i); };
  }, [on, today]);
  return { s, on, today };
}
const overdue = (deadline?: string) => !!deadline && new Date().toLocaleTimeString('en-GB', { timeZone: 'Asia/Karachi', hour12: false }) > deadline;

// Header ke neeche reminder: Principal ko pending classes, Teacher ko apni class ka reminder.
export function AttendanceAlerts() {
  const { profile } = useApp(); const path = usePathname(); const { s, on } = useSummary();
  if (!on || !s || !s.school_day || path.startsWith('/dashboard/attendance')) return null;
  const pending = (s.classes || []).filter((c: any) => !c.submitted && c.active_students > 0);
  if (!pending.length) return null;
  const late = overdue(s.deadline); const admin = ADMIN.includes(profile.role);
  return (
    <div role="alert" className={`no-print mb-4 flex flex-wrap items-center gap-3 rounded-2xl border p-3 text-sm ${late ? 'border-red-200 bg-red-50 text-red-800' : 'border-amber-200 bg-amber-50 text-amber-800'}`}>
      <AlertTriangle className="h-5 w-5 shrink-0" />
      <div className="min-w-0 flex-1">{admin ? <><b>{pending.length} class(es)</b> ki aaj ki attendance submit nahi hui: {pending.map((c: any) => className(c)).join(', ')}</> : <><b>Reminder:</b> {pending.map((c: any) => className(c)).join(', ')} ki aaj ki attendance abhi pending hai.</>}{late && ` (deadline ${String(s.deadline).slice(0, 5)} guzar chuki)`}</div>
      <Link href="/dashboard/attendance" className="rounded-xl bg-white px-3 py-1.5 font-semibold text-navy shadow-sm hover:shadow">{admin ? 'Dekhein' : 'Attendance lagayein'}</Link>
    </div>
  );
}

// Dashboard par chhota summary card
export function AttendanceSnapshot() {
  const { s, on } = useSummary();
  if (!on) return null;
  if (!s) return <div className="card"><div className="skeleton h-20" /></div>;
  const cl: any[] = s.classes || []; const t = cl.reduce((a, c) => ({ p: a.p + c.present, a: a.a + c.absent, l: a.l + c.late, v: a.v + c.leave, n: a.n + c.total, sub: a.sub + (c.submitted ? 1 : 0) }), { p: 0, a: 0, l: 0, v: 0, n: 0, sub: 0 });
  const pending = cl.filter((c) => !c.submitted && c.active_students > 0);
  return (
    <div className="card">
      <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="flex items-center gap-2 font-bold text-navy"><CalendarCheck className="h-5 w-5 text-royal" />Aaj ki Attendance Register</h3><Link href="/dashboard/attendance" className="text-sm font-semibold text-royal hover:underline">Register kholein →</Link></div>
      {!s.school_day ? <p className="mt-2 text-sm text-slate-500">Aaj school band hai (weekend / holiday).</p> : (<>
        <div className="mt-3 grid grid-cols-2 gap-2 text-center sm:grid-cols-5">
          {[['Present', t.p, 'text-emerald-600'], ['Absent', t.a, 'text-red-600'], ['Late', t.l, 'text-amber-600'], ['Leave', t.v, 'text-sky-600'], ['Attendance', t.n ? `${pct(t.p, t.l, t.n)}%` : '—', 'text-royal']].map(([l, v, c]) => <div key={l as string} className="rounded-xl bg-lilac/60 p-2"><div className={`text-xl font-extrabold ${c}`}>{v}</div><div className="text-xs text-slate-500">{l}</div></div>)}
        </div>
        <div className="mt-3 flex items-center gap-2 text-sm">{pending.length ? <><AlertTriangle className="h-4 w-4 text-amber-600" /><span className="text-amber-800"><b>{pending.length}</b> pending: {pending.map((c) => className(c)).join(', ')}</span></> : cl.length ? <><CheckCircle2 className="h-4 w-4 text-emerald-600" /><span className="text-emerald-800">Tamam classes submit ho chuki hain ({t.sub}/{cl.length}).</span></> : <span className="text-slate-500">Koi class nahi.</span>}</div></>)}
    </div>
  );
}
