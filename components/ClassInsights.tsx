'use client';
import { useEffect, useState } from 'react';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { motion } from 'framer-motion';
import { Award, BookOpen, CalendarCheck, ClipboardList, Download, Printer, Users, Wallet, FileSpreadsheet } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import Counter from '@/components/Counter';
import { downloadCSV, downloadExcel, openPrint, tableHtml } from '@/lib/print';

const iso = (d: Date) => d.toISOString().slice(0, 10);
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Karachi' });
const ax = { stroke: '#94a3b8', fontSize: 11 };

// Har query .eq('class_id', classId) ke saath – is class ke ilawa koi record nahi aata (aur RLS school bhi check karti hai).
export function ClassOverview({ classId, canFin }: { classId: string; canFin: boolean }) {
  const [d, setD] = useState<any>(null);
  useEffect(() => {
    let alive = true; setD(null);
    (async () => {
      const since = iso(new Date(Date.now() - 14 * 864e5));
      const [st, att, trend, fees, exams, subs, res] = await Promise.all([
        supabase.from('students').select('status').eq('class_id', classId).limit(5000),
        supabase.from('attendance').select('status').eq('class_id', classId).eq('date', today()),
        supabase.from('attendance').select('date,status').eq('class_id', classId).gte('date', since).limit(5000),
        canFin ? supabase.from('fees').select('paid,balance').eq('class_id', classId).limit(5000) : Promise.resolve({ data: null } as any),
        supabase.from('exams').select('id', { count: 'exact', head: true }).eq('class_id', classId),
        supabase.from('subjects').select('id', { count: 'exact', head: true }).eq('class_id', classId),
        supabase.from('results').select('percentage,exams(name)').eq('class_id', classId).limit(5000),
      ]);
      if (!alive) return;
      const s = st.data || [], a = att.data || [];
      const by: Record<string, { p: number; t: number }> = {};
      (trend.data || []).forEach((r: any) => { const o = (by[r.date] ||= { p: 0, t: 0 }); o.t++; if (r.status === 'present' || r.status === 'late') o.p++; });
      const ex: Record<string, number[]> = {};
      (res.data || []).forEach((r: any) => (ex[r.exams?.name || 'Exam'] ||= []).push(Number(r.percentage)));
      setD({
        total: s.length, active: s.filter((x: any) => x.status === 'active').length,
        present: a.filter((x: any) => x.status === 'present' || x.status === 'late').length, marked: a.length,
        paid: fees.data ? fees.data.reduce((t: number, r: any) => t + Number(r.paid || 0), 0) : null,
        pending: fees.data ? fees.data.reduce((t: number, r: any) => t + Number(r.balance || 0), 0) : null,
        exams: exams.count || 0, subjects: subs.count || 0, results: (res.data || []).length,
        trend: Object.entries(by).sort().map(([k, v]) => ({ day: k.slice(5), pct: Math.round((v.p / v.t) * 100) })),
        examAvg: Object.entries(ex).map(([name, arr]) => ({ name, avg: Math.round(arr.reduce((x, y) => x + y, 0) / arr.length) })),
      });
    })();
    return () => { alive = false; };
  }, [classId, canFin]);

  if (!d) return <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-24" />)}</div>;
  const cards = [
    { l: 'Registered students', v: d.total, s: `${d.active} active`, i: Users, c: 'from-[#3B5BDB] to-[#818CF8]' },
    { l: 'Present today', v: d.present, s: d.marked ? `${d.marked} marked` : 'Abhi mark nahi', i: CalendarCheck, c: 'from-[#24498C] to-[#5B86E0]' },
    ...(d.paid !== null ? [{ l: 'Fees collected (PKR)', v: d.paid, i: Wallet, c: 'from-[#0891B2] to-[#06B6D4]' }, { l: 'Pending fees (PKR)', v: d.pending, i: Wallet, c: 'from-[#2E5BA8] to-[#6C8BD1]' }] : []),
    { l: 'Exams', v: d.exams, i: ClipboardList, c: 'from-[#0891B2] to-[#06B6D4]' },
    { l: 'Subjects', v: d.subjects, i: BookOpen, c: 'from-[#34508F] to-[#6C8BD1]' },
    { l: 'Result entries', v: d.results, i: Award, c: 'from-[#1E3A78] to-[#3D63B8]' },
  ];
  const Empty = () => <div className="grid h-full place-items-center text-sm text-slate-400">Is class ka data abhi nahi.</div>;
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c: any, i) => (
          <motion.div key={c.l} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }} className="card flex items-center gap-4">
            <span className={`grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br ${c.c} text-white shadow-lg`}><c.i className="h-6 w-6" /></span>
            <div><div className="text-2xl font-extrabold text-navy"><Counter value={c.v} /></div><div className="text-xs text-slate-500">{c.l}</div>{c.s && <div className="text-[11px] text-slate-400">{c.s}</div>}</div>
          </motion.div>))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="card"><h3 className="mb-3 font-bold text-navy">Attendance % (last 14 days)</h3><div className="h-56">{d.trend.length ? <ResponsiveContainer width="100%" height="100%"><AreaChart data={d.trend}><CartesianGrid strokeDasharray="3 3" stroke="rgba(37,99,235,.18)" /><XAxis dataKey="day" {...ax} /><YAxis domain={[0, 100]} {...ax} /><Tooltip /><Area dataKey="pct" stroke="#7C5CF6" fill="#7FD3C3" fillOpacity={0.3} /></AreaChart></ResponsiveContainer> : <Empty />}</div></div>
        <div className="card"><h3 className="mb-3 font-bold text-navy">Exam-wise average %</h3><div className="h-56">{d.examAvg.length ? <ResponsiveContainer width="100%" height="100%"><BarChart data={d.examAvg}><CartesianGrid strokeDasharray="3 3" stroke="rgba(37,99,235,.18)" /><XAxis dataKey="name" {...ax} /><YAxis domain={[0, 100]} {...ax} /><Tooltip /><Bar dataKey="avg" fill="#06B6D4" radius={[6, 6, 0, 0]} /></BarChart></ResponsiveContainer> : <Empty />}</div></div>
      </div>
    </div>
  );
}

type Out = { title: string; headers: string[]; rows: any[][] };

export function ClassReports({ classId, className, school, canFin }: { classId: string; className: string; school: string; canFin: boolean }) {
  const kinds = [['students', 'Student list'], ['attendance', 'Attendance summary'], ...(canFin ? [['fees', 'Fee report']] : []), ['results', 'Result sheet']];
  const [type, setType] = useState('students'); const [from, setFrom] = useState(iso(new Date(Date.now() - 30 * 864e5))); const [to, setTo] = useState(iso(new Date()));
  const [out, setOut] = useState<Out | null>(null); const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  useEffect(() => setOut(null), [classId]);

  async function run() {
    setBusy(true); setErr(''); setOut(null);
    try {
      if (type === 'students') {
        const { data, error } = await supabase.from('students').select('student_code,full_name,father_name,roll_no,parent_contact,status').eq('class_id', classId).order('roll_no').limit(5000); if (error) throw error;
        setOut({ title: `Student List – ${className}`, headers: ['ID', 'Name', 'Father', 'Roll', 'Parent contact', 'Status'], rows: (data || []).map((r: any) => [r.student_code, r.full_name, r.father_name, r.roll_no, r.parent_contact, r.status]) });
      } else if (type === 'attendance') {
        const { data, error } = await supabase.from('attendance').select('student_id,status,students(full_name,roll_no)').eq('class_id', classId).gte('date', from).lte('date', to).limit(20000); if (error) throw error;
        const m: Record<string, any> = {};
        (data || []).forEach((r: any) => { const o = (m[r.student_id] ||= { n: r.students?.full_name, roll: r.students?.roll_no, p: 0, a: 0, l: 0, lv: 0 }); if (r.status === 'present') o.p++; else if (r.status === 'absent') o.a++; else if (r.status === 'late') o.l++; else o.lv++; });
        setOut({ title: `Attendance ${from} to ${to} – ${className}`, headers: ['Roll', 'Student', 'Present', 'Absent', 'Late', 'Leave', 'Attendance %'], rows: Object.values(m).map((o: any) => { const t = o.p + o.a + o.l + o.lv; return [o.roll, o.n, o.p, o.a, o.l, o.lv, t ? Math.round(((o.p + o.l) / t) * 100) + '%' : '—']; }) });
      } else if (type === 'fees') {
        const { data, error } = await supabase.from('fees').select('title,month,amount,discount,late_fee,paid,balance,students(full_name)').eq('class_id', classId).order('created_at', { ascending: false }).limit(5000); if (error) throw error;
        const rows: any[][] = (data || []).map((r: any) => [r.students?.full_name, r.title, r.month, r.amount, r.discount, r.late_fee, r.paid, r.balance]);
        const sum = (i: number) => rows.reduce((a, r) => a + Number(r[i] || 0), 0);
        rows.push(['TOTAL', '', '', sum(3), sum(4), sum(5), sum(6), sum(7)]);
        setOut({ title: `Fee Report (PKR) – ${className}`, headers: ['Student', 'Fee', 'Month', 'Amount', 'Discount', 'Late fee', 'Paid', 'Pending'], rows });
      } else {
        const { data, error } = await supabase.from('results').select('student_id,obtained_marks,total_marks,percentage,students(full_name,roll_no),exams(name)').eq('class_id', classId).limit(20000); if (error) throw error;
        const m: Record<string, any> = {};
        (data || []).forEach((r: any) => { const k = `${r.student_id}`; const o = (m[k] ||= { n: r.students?.full_name, roll: r.students?.roll_no, ob: 0, tt: 0 }); o.ob += Number(r.obtained_marks); o.tt += Number(r.total_marks); });
        const rows = Object.values(m).map((o: any) => ({ ...o, pct: o.tt ? (o.ob / o.tt) * 100 : 0 })).sort((a: any, b: any) => b.pct - a.pct);
        setOut({ title: `Result Sheet – ${className}`, headers: ['Position', 'Roll', 'Student', 'Obtained', 'Total', '%'], rows: rows.map((o: any, i: number) => [i + 1, o.roll, o.n, o.ob, o.tt, o.pct.toFixed(1) + '%']) });
      }
    } catch (e: any) { setErr(e.message || 'Report nahi ban saki'); }
    setBusy(false);
  }
  const file = () => `${className}-${type}`.replace(/\s+/g, '_');

  return (
    <div className="space-y-4">
      <div className="card flex flex-wrap items-end gap-3">
        <div><label className="label">Report</label><select className="input !w-auto" value={type} onChange={(e) => setType(e.target.value)}>{kinds.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
        {type === 'attendance' && <><div><label className="label">From</label><input type="date" className="input" value={from} onChange={(e) => setFrom(e.target.value)} /></div><div><label className="label">To</label><input type="date" className="input" value={to} onChange={(e) => setTo(e.target.value)} /></div></>}
        <button className="btn btn-primary" onClick={run} disabled={busy}>{busy ? 'Ban rahi hai…' : `Generate – ${className}`}</button>
      </div>
      {err && <p className="text-sm text-red-600">{err}</p>}
      {out && (
        <div className="card !p-0 overflow-hidden">
          <div className="no-print flex flex-wrap items-center gap-2 border-b border-mint-200 p-3"><b className="mr-auto text-navy">{out.title}</b>
            <button className="btn btn-ghost !py-1.5" onClick={() => openPrint(out.title, tableHtml(out.title, school, out.headers, out.rows))}><Printer className="h-4 w-4" /> Print / PDF</button>
            <button className="btn btn-ghost !py-1.5" onClick={() => downloadExcel(file(), out.title, out.headers, out.rows)}><FileSpreadsheet className="h-4 w-4" /> Excel</button>
            <button className="btn btn-ghost !py-1.5" onClick={() => downloadCSV(file(), out.headers, out.rows)}><Download className="h-4 w-4" /> CSV</button></div>
          <div className="overflow-x-auto"><table className="w-full"><thead><tr>{out.headers.map((h) => <th key={h} className="th">{h}</th>)}</tr></thead><tbody className="divide-y divide-mint-100">{out.rows.length ? out.rows.map((r, i) => <tr key={i} className="hover:bg-lilac/60">{r.map((c, j) => <td key={j} className="td">{c ?? '—'}</td>)}</tr>) : <tr><td className="td py-10 text-center text-slate-500" colSpan={out.headers.length}>Is class ka koi record nahi.</td></tr>}</tbody></table></div>
        </div>
      )}
    </div>
  );
}
