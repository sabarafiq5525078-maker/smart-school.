'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useApp } from '@/components/AppContext';
import { downloadCSV, openPrint, tableHtml } from '@/lib/print';

const TYPES = [['students', 'Student list'], ['attendance', 'Attendance report'], ['fees', 'Fee report'], ['results', 'Exam result sheet (with position)'], ['teacher-att', 'Teacher attendance'], ['financial', 'Financial summary (monthly)']];
const iso = (d: Date) => d.toISOString().slice(0, 10);

export default function ReportsPage() {
  const { school, profile } = useApp();
  const [type, setType] = useState('students'); const [cid, setCid] = useState(''); const [exam, setExam] = useState('');
  const [from, setFrom] = useState(iso(new Date(Date.now() - 30 * 864e5))); const [to, setTo] = useState(iso(new Date()));
  const [classes, setClasses] = useState<any[]>([]); const [exams, setExams] = useState<any[]>([]);
  const [out, setOut] = useState<{ title: string; headers: string[]; rows: any[][] } | null>(null); const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const canFin = ['school_owner', 'administrator', 'accountant'].includes(profile.role);

  useEffect(() => { supabase.from('classes').select('id,name,section').order('sort_order').then(({ data }) => setClasses(data || [])); supabase.from('exams').select('id,name,class_id').then(({ data }) => setExams(data || [])); }, []);
  const cn = (id: string) => { const c = classes.find((x) => x.id === id); return c ? `${c.name} ${c.section}`.trim() : ''; };

  async function run() {
    setBusy(true); setErr(''); setOut(null);
    try {
      if (type === 'students') {
        let q = supabase.from('students').select('student_code,full_name,father_name,class_id,roll_no,parent_contact,status').order('full_name').limit(5000); if (cid) q = q.eq('class_id', cid);
        const { data, error } = await q; if (error) throw error;
        setOut({ title: 'Student List', headers: ['ID', 'Name', 'Father', 'Class', 'Roll', 'Parent contact', 'Status'], rows: (data || []).map((r: any) => [r.student_code, r.full_name, r.father_name, cn(r.class_id), r.roll_no, r.parent_contact, r.status]) });
      } else if (type === 'attendance') {
        let q = supabase.from('attendance').select('student_id,status,students(full_name,roll_no,class_id)').gte('date', from).lte('date', to).limit(20000); if (cid) q = q.eq('class_id', cid);
        const { data, error } = await q; if (error) throw error;
        const m: any = {}; (data || []).forEach((r: any) => { const o = (m[r.student_id] ||= { n: r.students?.full_name, roll: r.students?.roll_no, c: r.students?.class_id, p: 0, a: 0, l: 0, lv: 0 }); if (r.status === 'present') o.p++; else if (r.status === 'absent') o.a++; else if (r.status === 'late') o.l++; else o.lv++; });
        setOut({ title: `Attendance ${from} to ${to}`, headers: ['Roll', 'Student', 'Class', 'Present', 'Absent', 'Late', 'Leave', 'Attendance %'], rows: Object.values(m).map((o: any) => { const t = o.p + o.a + o.l + o.lv; return [o.roll, o.n, cn(o.c), o.p, o.a, o.l, o.lv, t ? Math.round(((o.p + o.l) / t) * 100) + '%' : '']; }) });
      } else if (type === 'fees') {
        let q = supabase.from('fees').select('title,month,amount,discount,late_fee,paid,balance,class_id,students(full_name)').order('created_at', { ascending: false }).limit(5000); if (cid) q = q.eq('class_id', cid);
        const { data, error } = await q; if (error) throw error;
        const rows = (data || []).map((r: any) => [r.students?.full_name, cn(r.class_id), r.title, r.month, r.amount, r.discount, r.late_fee, r.paid, r.balance]);
        const sum = (i: number) => rows.reduce((a: number, r: any) => a + Number(r[i] || 0), 0);
        rows.push(['TOTAL', '', '', '', sum(4), sum(5), sum(6), sum(7), sum(8)]);
        setOut({ title: 'Fee Report (PKR)', headers: ['Student', 'Class', 'Fee', 'Month', 'Amount', 'Discount', 'Late fee', 'Paid', 'Pending'], rows });
      } else if (type === 'results') {
        if (!exam) throw new Error('Pehle exam select karein.');
        const { data, error } = await supabase.from('results').select('student_id,total_marks,obtained_marks,students(full_name,roll_no)').eq('exam_id', exam).limit(20000); if (error) throw error;
        const m: any = {}; (data || []).forEach((r: any) => { const o = (m[r.student_id] ||= { n: r.students?.full_name, roll: r.students?.roll_no, t: 0, o: 0, s: 0 }); o.t += Number(r.total_marks); o.o += Number(r.obtained_marks); o.s++; });
        const list: any[] = Object.values(m).map((o: any) => ({ ...o, pct: o.t ? (o.o * 100) / o.t : 0 })).sort((a: any, b: any) => b.pct - a.pct);
        const grade = (p: number) => (p >= 80 ? 'A1' : p >= 70 ? 'A' : p >= 60 ? 'B' : p >= 50 ? 'C' : p >= 40 ? 'D' : p >= 33 ? 'E' : 'F');
        setOut({ title: 'Result Sheet', headers: ['Position', 'Roll', 'Student', 'Subjects', 'Total', 'Obtained', '%', 'Grade', 'Status'], rows: list.map((o, i) => [i + 1, o.roll, o.n, o.s, o.t, o.o, o.pct.toFixed(1), grade(o.pct), o.pct >= 33 ? 'Pass' : 'Fail']) });
      } else if (type === 'teacher-att') {
        const { data, error } = await supabase.from('teacher_attendance').select('date,status,teachers(full_name)').gte('date', from).lte('date', to).order('date').limit(20000); if (error) throw error;
        setOut({ title: `Teacher Attendance ${from} to ${to}`, headers: ['Date', 'Teacher', 'Status'], rows: (data || []).map((r: any) => [r.date, r.teachers?.full_name, r.status]) });
      } else if (type === 'financial') {
        if (!canFin) throw new Error('Financial report sirf owner/administrator/accountant dekh sakte hain.');
        const { data, error } = await supabase.from('payments').select('amount,paid_on').gte('paid_on', from).lte('paid_on', to).limit(20000); if (error) throw error;
        const m: any = {}; (data || []).forEach((r: any) => { const k = r.paid_on.slice(0, 7); m[k] = (m[k] || 0) + Number(r.amount); });
        const rows = Object.entries(m).sort().map(([k, v]) => [k, v]); rows.push(['TOTAL', Object.values(m).reduce((a: any, b: any) => a + b, 0)]);
        setOut({ title: `Financial Summary ${from} to ${to} (PKR)`, headers: ['Month', 'Collected'], rows });
      }
    } catch (e: any) { setErr(e.message); }
    setBusy(false);
  }

  return (
    <div className="space-y-4">
      <div><h1 className="text-2xl font-extrabold text-navy">Reports</h1><p className="text-sm text-slate-500">Filter lagayein, preview dekhein, phir CSV (Excel mein khulta hai) ya PDF (Print → Save as PDF) nikalein.</p></div>
      <div className="card grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div className="lg:col-span-2"><label className="label">Report</label><select className="input" value={type} onChange={(e) => setType(e.target.value)}>{TYPES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
        <div><label className="label">Class</label><select className="input" value={cid} onChange={(e) => setCid(e.target.value)}><option value="">All</option>{classes.map((c) => <option key={c.id} value={c.id}>{c.name} {c.section}</option>)}</select></div>
        {type === 'results' ? <div className="lg:col-span-2"><label className="label">Exam</label><select className="input" value={exam} onChange={(e) => setExam(e.target.value)}><option value="">Select…</option>{exams.filter((x) => !cid || x.class_id === cid).map((x) => <option key={x.id} value={x.id}>{x.name} – {cn(x.class_id)}</option>)}</select></div>
          : <><div><label className="label">From</label><input type="date" className="input" value={from} onChange={(e) => setFrom(e.target.value)} /></div><div><label className="label">To</label><input type="date" className="input" value={to} onChange={(e) => setTo(e.target.value)} /></div></>}
        <button className="btn btn-primary lg:col-span-5" onClick={run} disabled={busy}>{busy ? 'Generating…' : 'Generate report'}</button>
      </div>
      {err && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-600">{err}</p>}
      {out && <div className="card !p-0"><div className="flex flex-wrap items-center justify-between gap-2 p-4"><b className="text-navy">{out.title} — {out.rows.length} rows</b>
        <div className="flex gap-2"><button className="btn btn-ghost" onClick={() => downloadCSV(out.title.replace(/\W+/g, '-'), out.headers, out.rows)}>Download CSV/Excel</button><button className="btn btn-primary" onClick={() => openPrint(out.title, tableHtml(out.title, school?.name || '', out.headers, out.rows))}>Print / PDF</button></div></div>
        <div className="max-h-[480px] overflow-auto"><table className="w-full"><thead><tr>{out.headers.map((h) => <th key={h} className="th">{h}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{out.rows.slice(0, 500).map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} className="td">{c ?? ''}</td>)}</tr>)}</tbody></table></div>
        {out.rows.length === 0 && <p className="p-6 text-center text-sm text-slate-500">Is filter ke liye koi data nahi.</p>}</div>}
    </div>
  );
}
