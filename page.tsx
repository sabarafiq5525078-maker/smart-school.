'use client';
import { useEffect, useState } from 'react';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { motion } from 'framer-motion';
import { supabase } from '@/lib/supabase';
import { useApp } from '@/components/AppContext';
import Counter from '@/components/Counter';
import { FIN } from '@/lib/modules';
import Link from 'next/link';
import { AttendanceSnapshot } from '@/components/attendance/Alerts';
import RegistrationBanner from '@/components/registration/Banner';
import { Sparkles, Users, GraduationCap, School, CalendarCheck, UserCheck, Wallet, AlertCircle, UserPlus, Award, BarChart3, Receipt } from 'lucide-react';

const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Karachi' });
const monthKey = (d: string) => (d || '').slice(0, 7);
const daysAgo = (n: number) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);

export default function Dashboard() {
  const { profile, school } = useApp();
  const canFin = FIN.includes(profile.role);
  const isAdmin = ['school_owner', 'administrator', 'principal'].includes(profile.role);
  const [d, setD] = useState<any>(null);

  useEffect(() => {
    if (profile.role === 'super_admin') return;
    (async () => {
      const t = today();
      const head = (tb: string) => supabase.from(tb).select('id', { count: 'exact', head: true });
      const [st, te, cl, att, tatt, fees, pays, att30, res, cls, stu, ex, rec, acts, notes, newest] = await Promise.all([
        head('students'), head('teachers'), head('classes'),
        supabase.from('attendance').select('status').eq('date', t),
        supabase.from('teacher_attendance').select('status').eq('date', t),
        canFin ? supabase.from('fees').select('amount,discount,late_fee,paid,balance').limit(5000) : Promise.resolve({ data: [] } as any),
        canFin ? supabase.from('payments').select('amount,paid_on').gte('paid_on', daysAgo(180)).limit(5000) : Promise.resolve({ data: [] } as any),
        supabase.from('attendance').select('date,status').gte('date', daysAgo(30)).limit(5000),
        supabase.from('results').select('class_id,percentage').limit(5000),
        supabase.from('classes').select('id,name,section'),
        supabase.from('students').select('admission_date,created_at').limit(5000),
        supabase.from('exams').select('name,start_date').gte('start_date', t).order('start_date').limit(5),
        supabase.from('results').select('percentage,grade,created_at,students(full_name),subjects(name)').order('created_at', { ascending: false }).limit(5),
        isAdmin ? supabase.from('audit_logs').select('table_name,action,created_at').order('created_at', { ascending: false }).limit(6) : Promise.resolve({ data: [] } as any),
        supabase.from('notifications').select('title,message,created_at').order('created_at', { ascending: false }).limit(4),
        supabase.from('students').select('id,full_name,student_code,class_id,created_at').order('created_at', { ascending: false }).limit(5),
      ]);

      const cnt = (rows: any[], s: string) => (rows || []).filter((r) => r.status === s).length;
      const attData = att.data || [];
      const byDate: Record<string, { p: number; t: number }> = {};
      (att30.data || []).forEach((r: any) => { const o = (byDate[r.date] ||= { p: 0, t: 0 }); o.t++; if (r.status === 'present' || r.status === 'late') o.p++; });
      const attChart = Object.entries(byDate).sort().map(([k, v]) => ({ day: k.slice(5), pct: Math.round((v.p / v.t) * 100) }));

      const payByMonth: Record<string, number> = {};
      (pays.data || []).forEach((p: any) => { const k = monthKey(p.paid_on); payByMonth[k] = (payByMonth[k] || 0) + Number(p.amount); });
      const feeChart = Object.entries(payByMonth).sort().map(([k, v]) => ({ month: k, amount: v }));

      const cname = (id: string) => { const c = (cls.data || []).find((x: any) => x.id === id); return c ? `${c.name} ${c.section}`.trim() : '?'; };
      const perf: Record<string, number[]> = {};
      (res.data || []).forEach((r: any) => (perf[r.class_id] ||= []).push(Number(r.percentage)));
      const perfChart = Object.entries(perf).map(([id, a]) => ({ name: cname(id), avg: Math.round(a.reduce((x, y) => x + y, 0) / a.length) }));

      const adm: Record<string, number> = {};
      (stu.data || []).forEach((s: any) => { const k = monthKey(s.admission_date || s.created_at); adm[k] = (adm[k] || 0) + 1; });
      const admChart = Object.entries(adm).sort().slice(-12).map(([k, v]) => ({ month: k, students: v }));

      const feeRows = fees.data || [];
      setD({
        students: st.count || 0, teachers: te.count || 0, classes: cl.count || 0,
        present: cnt(attData, 'present') + cnt(attData, 'late'), absent: cnt(attData, 'absent'), marked: attData.length,
        tPresent: cnt(tatt.data || [], 'present') + cnt(tatt.data || [], 'late'), tTotal: (tatt.data || []).length,
        collected: feeRows.reduce((a: number, r: any) => a + Number(r.paid), 0), pending: feeRows.reduce((a: number, r: any) => a + Number(r.balance), 0),
        newest: (newest.data || []).map((x: any) => ({ ...x, cname: cname(x.class_id) })), attChart, feeChart, perfChart, admChart, exams: ex.data || [], recent: rec.data || [], acts: acts.data || [], notes: notes.data || [],
      });
    })();
  }, [profile, canFin, isAdmin]);

  if (profile.role === 'super_admin') return <div className="card"><h1 className="text-xl font-bold text-navy">Platform Admin</h1><p className="mt-1 text-sm text-slate-600">Schools aur plans ko "Platform" / "Plans" menu se manage karein. Schools ka private data aap ko nazar nahi aata.</p></div>;
  if (!d) return <div className="grid h-64 place-items-center"><div className="spinner" /></div>;

  const stats = [
    { l: 'Total Students', v: d.students, i: Users, c: 'from-[#1D4ED8] to-[#7C5CF6]' }, { l: 'Total Teachers', v: d.teachers, i: GraduationCap, c: 'from-[#34508F] to-[#6C8BD1]' }, { l: 'Total Classes', v: d.classes, i: School, c: 'from-[#2E5BA8] to-[#6C8BD1]' },
    { l: "Today's Student Attendance", v: d.present, s: `${d.marked} marked, ${d.absent} absent`, i: CalendarCheck, c: 'from-[#24498C] to-[#5B86E0]' },
    { l: "Today's Teacher Attendance", v: d.tPresent, s: `${d.tTotal} marked`, i: UserCheck, c: 'from-[#4F46E5] to-[#A5B4FC]' },
    ...(canFin ? [{ l: 'Total Fee Collection', v: d.collected, p: 'PKR ', i: Wallet, c: 'from-[#0891B2] to-[#06B6D4]' }, { l: 'Pending Fees', v: d.pending, p: 'PKR ', i: AlertCircle, c: 'from-[#2E5BA8] to-[#6C8BD1]' }] : []),
  ];
  const Empty = () => <div className="grid h-full place-items-center text-sm text-slate-400">Abhi data nahi – records add hone par chart yahan nazar aayega.</div>;
  const chart = (title: string, data: any[], el: React.ReactNode) => <div className="card"><h3 className="mb-3 font-bold text-navy">{title}</h3><div className="h-56">{data.length ? <ResponsiveContainer width="100%" height="100%">{el as any}</ResponsiveContainer> : <Empty />}</div></div>;
  const ax = { stroke: '#94a3b8', fontSize: 11 };
  const Donut = ({ title, parts, pct }: { title: string; parts: { n: string; v: number; c: string }[]; pct: number | null }) => {
    const sum = parts.reduce((a, p) => a + p.v, 0);
    return (
      <div className="card"><h3 className="mb-3 font-bold text-navy">{title}</h3>
        {sum === 0 ? <div className="grid h-36 place-items-center text-sm text-slate-400">Aaj abhi koi attendance mark nahi hui.</div> : (
          <div className="flex items-center gap-5">
            <div className="relative h-36 w-36 shrink-0">
              <ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={parts} dataKey="v" nameKey="n" innerRadius={44} outerRadius={66} paddingAngle={3} stroke="none">{parts.map((p) => <Cell key={p.n} fill={p.c} />)}</Pie><Tooltip /></PieChart></ResponsiveContainer>
              {pct !== null && <div className="pointer-events-none absolute inset-0 grid place-items-center text-xl font-extrabold text-navy">{pct}%</div>}
            </div>
            <ul className="space-y-1.5 text-sm">{parts.map((p) => <li key={p.n} className="flex items-center gap-2"><span className="h-3 w-3 rounded-full" style={{ background: p.c }} /><span className="text-slate-600">{p.n}</span><b className="ml-auto pl-3 text-navy">{p.v}</b></li>)}</ul>
          </div>)}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#1D4ED8] via-[#4338CA] to-[#24498C] p-6 text-white shadow-glow sm:p-8">
        <span className="blob pointer-events-none absolute -right-10 -top-12 h-52 w-52 rounded-full bg-white/15 blur-2xl" />
        <span className="blob pointer-events-none absolute -bottom-16 left-1/3 h-48 w-48 rounded-full bg-cream/20 blur-3xl" style={{ animationDelay: '-5s' }} />
        <Sparkles className="animate-float-slow pointer-events-none absolute right-6 top-6 h-16 w-16 text-white/20" />
        <p className="relative text-xs font-bold uppercase tracking-[0.3em] text-white/80">{new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Karachi' })}</p>
        <h1 className="relative mt-2 text-2xl font-extrabold sm:text-3xl">Assalam o Alaikum, {String(profile.full_name || '').split(' ')[0]}</h1>
        <p className="relative mt-1 text-sm text-white/90">{school?.name} — plan: {school?.plan_code}{school?.plan_expires_at ? ` (expires ${new Date(school.plan_expires_at).toLocaleDateString()})` : ''}</p>
      </div>
      {isAdmin && <RegistrationBanner />}
      <div className="flex flex-wrap gap-2" aria-label="Quick actions">
        {([
          isAdmin && ['/dashboard/students?new=1', 'Register student', UserPlus, 'from-[#3B5BDB] to-[#818CF8]'],
          ['/dashboard/attendance', 'Mark attendance', CalendarCheck, 'from-[#24498C] to-[#5B86E0]'],
          canFin && ['/dashboard/fees', 'Add fee', Wallet, 'from-[#0891B2] to-[#06B6D4]'],
          canFin && ['/dashboard/payments', 'Receive payment', Receipt, 'from-[#0891B2] to-[#06B6D4]'],
          ['/dashboard/results', 'Enter results', Award, 'from-[#1E3A78] to-[#3D63B8]'],
          ['/dashboard/reports', 'Reports', BarChart3, 'from-[#6D28D9] to-[#A78BFA]'],
        ].filter(Boolean) as any[]).map(([h, l, I, c]) => <Link key={l} href={h} className={`inline-flex items-center gap-2 rounded-xl bg-gradient-to-r ${c} px-4 py-2.5 text-sm font-semibold text-white shadow-md transition hover:-translate-y-0.5 hover:shadow-lg`}><I className="h-4 w-4" />{l}</Link>)}
      </div>
      <AttendanceSnapshot />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((s: any, i) => <motion.div key={s.l} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }} className="card flex items-center gap-4">
          <span className={`grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br ${s.c} text-white shadow-lg`}><s.i className="h-6 w-6" /></span>
          <div><div className="text-2xl font-extrabold text-navy"><Counter value={s.v} prefix={s.p} /></div><div className="text-xs text-slate-500">{s.l}</div>{s.s && <div className="text-[11px] text-slate-400">{s.s}</div>}</div></motion.div>)}
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <Donut title="Student attendance – today" pct={d.marked ? Math.round((d.present / d.marked) * 100) : null} parts={[{ n: 'Present / Late', v: d.present, c: '#7C5CF6' }, { n: 'Absent', v: d.absent, c: '#2E5BA8' }, { n: 'Leave / other', v: Math.max(0, d.marked - d.present - d.absent), c: '#06B6D4' }, { n: 'Not marked', v: Math.max(0, d.students - d.marked), c: 'rgba(37,99,235,.22)' }]} />
        <Donut title="Teacher attendance – today" pct={d.tTotal ? Math.round((d.tPresent / d.tTotal) * 100) : null} parts={[{ n: 'Present / Late', v: d.tPresent, c: '#06B6D4' }, { n: 'Absent / leave', v: Math.max(0, d.tTotal - d.tPresent), c: '#7C5CF6' }, { n: 'Not marked', v: Math.max(0, d.teachers - d.tTotal), c: 'rgba(37,99,235,.22)' }]} />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        {chart('Attendance % (last 30 days)', d.attChart, <AreaChart data={d.attChart}><CartesianGrid strokeDasharray="3 3" stroke="rgba(37,99,235,.18)" /><XAxis dataKey="day" {...ax} /><YAxis domain={[0, 100]} {...ax} /><Tooltip /><Area type="monotone" dataKey="pct" stroke="#7C5CF6" strokeWidth={2.5} fill="#06B6D4" fillOpacity={0.28} /></AreaChart>)}
        {canFin && chart('Fee collection (PKR / month)', d.feeChart, <BarChart data={d.feeChart}><CartesianGrid strokeDasharray="3 3" stroke="rgba(37,99,235,.18)" /><XAxis dataKey="month" {...ax} /><YAxis {...ax} /><Tooltip /><Bar dataKey="amount" fill="#7C5CF6" radius={[6, 6, 0, 0]} /></BarChart>)}
        {chart('Class-wise performance (avg %)', d.perfChart, <BarChart data={d.perfChart}><CartesianGrid strokeDasharray="3 3" stroke="rgba(37,99,235,.18)" /><XAxis dataKey="name" {...ax} /><YAxis domain={[0, 100]} {...ax} /><Tooltip /><Bar dataKey="avg" fill="#06B6D4" radius={[6, 6, 0, 0]} /></BarChart>)}
        {chart('Monthly admissions', d.admChart, <LineChart data={d.admChart}><CartesianGrid strokeDasharray="3 3" stroke="rgba(37,99,235,.18)" /><XAxis dataKey="month" {...ax} /><YAxis allowDecimals={false} {...ax} /><Tooltip /><Line type="monotone" dataKey="students" stroke="#06B6D4" strokeWidth={2.5} dot={{ r: 3, fill: "#06B6D4" }} /></LineChart>)}
      </div>
      <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-4">
        <div className="card"><h3 className="mb-3 font-bold text-navy">Recent registrations</h3>{d.newest.length ? d.newest.map((r: any) => <div key={r.id} className="flex justify-between gap-2 border-b border-mint-100 py-2 text-sm last:border-0"><span className="truncate">{r.full_name} <span className="text-xs text-slate-400">{r.student_code}</span></span><Link href={`/dashboard/class/${r.class_id}?tab=students`} className="shrink-0 text-xs font-semibold text-royal">{r.cname}</Link></div>) : <p className="text-sm text-slate-400">Abhi koi registration nahi.</p>}</div>
        <div className="card"><h3 className="mb-3 font-bold text-navy">Upcoming exams</h3>{d.exams.length ? d.exams.map((e: any) => <div key={e.name + e.start_date} className="flex justify-between border-b border-slate-100 py-2 text-sm last:border-0"><span>{e.name}</span><span className="text-slate-500">{e.start_date}</span></div>) : <p className="text-sm text-slate-400">Koi upcoming exam nahi.</p>}</div>
        <div className="card"><h3 className="mb-3 font-bold text-navy">Recent results</h3>{d.recent.length ? d.recent.map((r: any, i: number) => <div key={i} className="flex justify-between border-b border-slate-100 py-2 text-sm last:border-0"><span>{r.students?.full_name} · {r.subjects?.name}</span><b>{r.percentage}% ({r.grade})</b></div>) : <p className="text-sm text-slate-400">Abhi koi result nahi.</p>}</div>
        <div className="card"><h3 className="mb-3 font-bold text-navy">Notifications & activity</h3>{[...d.notes.map((n: any) => ({ t: n.title, w: n.created_at })), ...d.acts.map((a: any) => ({ t: `${a.action} on ${a.table_name}`, w: a.created_at }))].slice(0, 6).map((x, i) => <div key={i} className="flex justify-between gap-2 border-b border-slate-100 py-2 text-sm last:border-0"><span className="truncate">{x.t}</span><span className="shrink-0 text-xs text-slate-400">{new Date(x.w).toLocaleDateString()}</span></div>)}{!d.notes.length && !d.acts.length && <p className="text-sm text-slate-400">Abhi koi activity nahi.</p>}</div>
      </div>
    </div>
  );
}
