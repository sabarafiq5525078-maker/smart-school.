'use client';
import { useEffect, useMemo, useState } from 'react';
import { FileSpreadsheet, FileText, Printer } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useApp } from '@/components/AppContext';
import { downloadCSV, downloadExcel } from '@/lib/print';
import { ST, STATUSES, addDays, className, fmtLong, fmtMonth, fmtShort, fmtTime, monthOf, monthStart, pct, printReport, rpc, sanitizeFile, todayPK, daysInMonth } from '@/lib/attendance';
import { ClassPicker, Modal, Msg, MonthCalendar, Stat, StatusLists, StatusPill } from '@/components/attendance/ui';

type Out = { title: string; meta: [string, string][]; summary?: [string, string | number, string?][]; headers: string[]; rows: any[][]; landscape?: boolean };

export default function Reports({ classes, classId, isOffice }: { classes: any[]; classId?: string; isOffice: boolean }) {
  const { school } = useApp();
  const [kind, setKind] = useState('daily'); const [cid, setCid] = useState(classId || (classes.length === 1 ? classes[0].id : ''));
  const [date, setDate] = useState(todayPK()); const [month, setMonth] = useState(monthOf(todayPK()));
  const [from, setFrom] = useState(monthStart(todayPK())); const [to, setTo] = useState(todayPK());
  const [student, setStudent] = useState(''); const [studs, setStuds] = useState<any[]>([]);
  const [out, setOut] = useState<Out | null>(null); const [cal, setCal] = useState<any>(null); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const allowSchool = isOffice && !classId; const cname = className(classes.find((c) => c.id === cid));

  const KINDS: [string, string][] = [['daily', 'Daily Attendance'], ['monthly', 'Monthly Attendance'], ['classwise', 'Class-wise Attendance'], ['absent', 'Absent Students'], ['student', 'Student Individual'], ...(allowSchool ? [['school', 'Complete School'] as [string, string]] : [])];
  useEffect(() => { setOut(null); setCal(null); setErr(''); }, [kind, cid, date, month, from, to, student]);
  useEffect(() => { if (classId) setCid(classId); }, [classId]);
  useEffect(() => { // student list for individual report
    setStudent(''); if (kind !== 'student' || !cid) { setStuds([]); return; }
    supabase.from('students').select('id,full_name,roll_no,student_code,status').eq('class_id', cid).order('roll_no').limit(1000).then(({ data }) => setStuds(data || []));
  }, [kind, cid]);

  const needClass = ['daily', 'monthly', 'student'].includes(kind) || (kind === 'classwise' && !allowSchool) || (kind === 'absent' && !allowSchool);
  const rangeKinds = ['classwise', 'absent', 'student', 'school'];

  async function generate() {
    setErr(''); setOut(null); setCal(null);
    if (needClass && !cid) return setErr('Pehle class select karein.');
    if (kind === 'student' && !student) return setErr('Student select karein.');
    if (rangeKinds.includes(kind) && from > to) return setErr('“From” date “To” se baad ki nahi ho sakti.');
    setBusy(true);
    try {
      if (kind === 'daily') {
        const d = await rpc('attendance_day_detail', { p_class: cid, p_date: date }); const s = d.session;
        if (!s) throw new Error('Is date ki attendance abhi submit nahi hui.');
        setOut({ title: `Daily Attendance Report – ${cname}`, meta: [['Class', cname], ['Date', fmtLong(date)], ['Submitted', fmtTime(s.submitted_at)]],
          summary: [['Total', s.n_total], ['Present', s.n_present, 'P'], ['Absent', s.n_absent, 'A'], ['Late', s.n_late, 'L'], ['Leave', s.n_leave, 'V']],
          headers: ['#', 'Student Name', 'Student ID', 'Roll No', 'Status', 'Remarks'], rows: d.rows.map((r: any, i: number) => [i + 1, r.full_name, r.student_code, r.roll_no || '', ST[r.status].label, r.remarks || '']) });
      } else if (kind === 'monthly') {
        const last = `${month}-${String(daysInMonth(month)).padStart(2, '0')}`;
        const rs = await rpc('attendance_range_summary', { p_from: `${month}-01`, p_to: last, p_class: cid });
        setOut({ title: `Monthly Attendance Report – ${cname}`, meta: [['Class', cname], ['Month', fmtMonth(month)]], headers: ['#', 'Roll', 'Student Name', 'Present', 'Absent', 'Late', 'Leave', 'Days', '%'],
          rows: rs.map((r: any, i: number) => [i + 1, r.roll_no || '', r.full_name, r.present, r.absent, r.late, r.leave, r.total, `${pct(r.present, r.late, r.total)}%`]),
          summary: [['Students', rs.length], ['Present days', rs.reduce((a: number, r: any) => a + r.present, 0), 'P'], ['Absent days', rs.reduce((a: number, r: any) => a + r.absent, 0), 'A']] });
      } else if (kind === 'classwise' || kind === 'school') {
        const rs = await rpc('attendance_range_summary', { p_from: from, p_to: to, p_class: kind === 'school' ? null : cid || null });
        const by: Record<string, any> = {}; rs.forEach((r: any) => { const o = (by[r.class_name] ||= { n: 0, p: 0, a: 0, l: 0, v: 0, t: 0 }); o.n++; o.p += r.present; o.a += r.absent; o.l += r.late; o.v += r.leave; o.t += r.total; });
        if (kind === 'school') {
          setOut({ title: 'Complete School Attendance Report', meta: [['Period', `${fmtShort(from)} – ${fmtShort(to)}`]], headers: ['Class', 'Students', 'Present days', 'Absent days', 'Late', 'Leave', 'Attendance %'],
            rows: Object.entries(by).map(([k, o]: any) => [k, o.n, o.p, o.a, o.l, o.v, `${pct(o.p, o.l, o.t)}%`]),
            summary: [['Classes', Object.keys(by).length], ['Students', rs.length], ['Overall', `${pct(rs.reduce((a: number, r: any) => a + r.present, 0), rs.reduce((a: number, r: any) => a + r.late, 0), rs.reduce((a: number, r: any) => a + r.total, 0)) ?? 0}%`]] });
        } else {
          setOut({ title: `Class-wise Attendance Report – ${cname || 'All classes'}`, meta: [['Class', cname || 'All classes'], ['Period', `${fmtShort(from)} – ${fmtShort(to)}`]], headers: ['#', 'Class', 'Roll', 'Student Name', 'Student ID', 'Present', 'Absent', 'Late', 'Leave', 'Days', '%'],
            rows: rs.map((r: any, i: number) => [i + 1, r.class_name, r.roll_no || '', r.full_name, r.student_code, r.present, r.absent, r.late, r.leave, r.total, `${pct(r.present, r.late, r.total)}%`]) });
        }
      } else if (kind === 'absent') {
        const rs = (await rpc('attendance_range_summary', { p_from: from, p_to: to, p_class: cid || null })).filter((r: any) => r.absent > 0).sort((a: any, b: any) => b.absent - a.absent);
        setOut({ title: `Absent Students Report${cid ? ` – ${cname}` : ''}`, meta: [['Class', cid ? cname : 'All classes'], ['Period', `${fmtShort(from)} – ${fmtShort(to)}`]], headers: ['#', 'Class', 'Roll', 'Student Name', 'Student ID', 'Absent days', 'Parent contact'],
          rows: rs.map((r: any, i: number) => [i + 1, r.class_name, r.roll_no || '', r.full_name, r.student_code, r.absent, r.parent_contact || '']), summary: [['Students', rs.length, 'A'], ['Absent days', rs.reduce((a: number, r: any) => a + r.absent, 0), 'A']] });
      } else if (kind === 'student') {
        const st = studs.find((x) => x.id === student);
        const { data, error } = await supabase.from('attendance').select('date,status,remarks').eq('student_id', student).gte('date', from).lte('date', to).order('date').limit(1000);
        if (error) throw error; const d = data || []; const c = (k: string) => d.filter((x: any) => x.status === k).length;
        setCal(Object.fromEntries(d.map((x: any) => [x.date, x.status])));
        setOut({ title: `Student Attendance Report – ${st?.full_name}`, meta: [['Student', `${st?.full_name} (${st?.student_code})`], ['Class', cname], ['Roll No', st?.roll_no || '—'], ['Period', `${fmtShort(from)} – ${fmtShort(to)}`]],
          summary: [['Days', d.length], ['Present', c('present'), 'P'], ['Absent', c('absent'), 'A'], ['Late', c('late'), 'L'], ['Leave', c('leave'), 'V'], ['Attendance', `${pct(c('present'), c('late'), d.length) ?? 0}%`]],
          headers: ['#', 'Date', 'Day', 'Status', 'Remarks'], rows: d.map((x: any, i: number) => [i + 1, fmtShort(x.date), fmtLong(x.date).split(',')[0], ST[x.status].label, x.remarks || '']) });
      }
    } catch (e: any) { setErr(e.message || String(e)); }
    setBusy(false);
  }

  const file = out ? sanitizeFile(out.title) : '';
  const calMonths = useMemo(() => { if (!cal) return []; const m: string[] = []; for (let x = monthOf(from); x <= monthOf(to) && m.length < 12; x = monthOf(addDays(`${x}-28`, 5))) m.push(x); return m; }, [cal, from, to]);

  return (
    <div className="space-y-4">
      <div className="card space-y-3">
        <div className="flex flex-wrap gap-2">{KINDS.map(([k, l]) => <button key={k} onClick={() => setKind(k)} className={`rounded-full px-4 py-1.5 text-sm font-semibold transition ${kind === k ? 'bg-navy text-cream' : 'bg-lilac text-navy hover:bg-mint-200'}`}>{l}</button>)}</div>
        <div className="flex flex-wrap items-end gap-3">
          {!classId && kind !== 'school' && <div><label className="label">Class</label><ClassPicker classes={classes} value={cid} onChange={setCid} all={allowSchool && ['classwise', 'absent'].includes(kind) ? 'All classes' : undefined} /></div>}
          {kind === 'daily' && <div><label className="label">Date</label><input type="date" className="input" value={date} max={todayPK()} onChange={(e) => setDate(e.target.value)} /></div>}
          {kind === 'monthly' && <div><label className="label">Month</label><input type="month" className="input" value={month} max={monthOf(todayPK())} onChange={(e) => e.target.value && setMonth(e.target.value)} /></div>}
          {kind === 'student' && <div><label className="label">Student</label><select className="input" value={student} onChange={(e) => setStudent(e.target.value)}><option value="">Select student…</option>{studs.map((s) => <option key={s.id} value={s.id}>{s.roll_no ? `${s.roll_no} – ` : ''}{s.full_name}{s.status !== 'active' ? ` (${s.status})` : ''}</option>)}</select></div>}
          {rangeKinds.includes(kind) && <><div><label className="label">From</label><input type="date" className="input" value={from} max={to} onChange={(e) => setFrom(e.target.value)} /></div><div><label className="label">To</label><input type="date" className="input" value={to} max={todayPK()} onChange={(e) => setTo(e.target.value)} /></div></>}
          <button className="btn btn-primary" onClick={generate} disabled={busy}>{busy ? 'Ban rahi hai…' : 'Report banayein'}</button>
        </div>
      </div>
      {err && <Msg kind="err">{err}</Msg>}
      {out && (
        <div className="card space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="font-extrabold text-navy">{out.title}</h3><p className="text-xs text-slate-500">{out.meta.map(([k, v]) => `${k}: ${v}`).join(' · ')}</p></div>
            <div className="no-print flex gap-2"><button className="btn btn-ghost" onClick={() => printReport({ school: school?.name || '', ...out })}><Printer className="h-4 w-4" />Print / PDF</button><button className="btn btn-ghost" onClick={() => downloadExcel(file, out.title, out.headers, out.rows)}><FileSpreadsheet className="h-4 w-4" />Excel</button><button className="btn btn-ghost" onClick={() => downloadCSV(file, out.headers, out.rows)}><FileText className="h-4 w-4" />CSV</button></div></div>
          {out.summary && <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">{out.summary.map(([k, v, c]) => <Stat key={k} label={k} value={v} tone={c === 'P' ? 'present' : c === 'A' ? 'absent' : c === 'L' ? 'late' : c === 'V' ? 'leave' : 'brand'} />)}</div>}
          {cal && calMonths.map((m) => <div key={m}><div className="mb-1 text-sm font-bold text-navy">{fmtMonth(m)}</div><MonthCalendar month={m} cellClass={(d) => (cal[d] ? `${ST[cal[d]].soft} border-transparent` : 'border-mint-200 bg-white')} render={(d) => cal[d] ? <span className={`text-xs font-bold ${ST[cal[d]].text}`}>{ST[cal[d]].label}</span> : null} /></div>)}
          {out.rows.length === 0 ? <p className="py-6 text-center text-sm text-slate-500">Is muddat mein koi record nahi mila.</p> : (
            <div className="overflow-x-auto rounded-xl border border-mint-200"><table className="w-full"><thead><tr>{out.headers.map((h) => <th key={h} className="th">{h}</th>)}</tr></thead>
              <tbody className="divide-y divide-mint-100">{out.rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} className="td">{c}</td>)}</tr>)}</tbody></table></div>)}
        </div>)}
    </div>
  );
}

// ---------------------------------------------------------------------------
// History: kisi bhi class ke submitted din, click karke us din ke present/absent naam.
// ---------------------------------------------------------------------------
export function History({ classes, classId }: { classes: any[]; classId?: string }) {
  const [cid, setCid] = useState(classId || (classes.length === 1 ? classes[0].id : '')); const [from, setFrom] = useState(addDays(todayPK(), -30)); const [to, setTo] = useState(todayPK());
  const [rows, setRows] = useState<any[]>([]); const [err, setErr] = useState(''); const [open, setOpen] = useState<{ s: any; d: any } | null>(null);
  useEffect(() => { if (classId) setCid(classId); }, [classId]);
  useEffect(() => {
    setErr('');
    let q = supabase.from('attendance_sessions').select('id,class_id,date,submitted_at,n_total,n_present,n_absent,n_late,n_leave,correction_count').gte('date', from).lte('date', to).order('date', { ascending: false }).limit(1000);
    if (cid) q = q.eq('class_id', cid);
    q.then(({ data, error }) => { if (error) setErr(error.message); else setRows(data || []); });
  }, [cid, from, to]);
  const cn = (id: string) => className(classes.find((c) => c.id === id));
  async function view(s: any) { setOpen({ s, d: null }); try { setOpen({ s, d: await rpc('attendance_day_detail', { p_class: s.class_id, p_date: s.date }) }); } catch (e: any) { setErr(e.message); setOpen(null); } }
  return (
    <div className="space-y-3">
      <div className="no-print flex flex-wrap items-center gap-2">
        {!classId && <ClassPicker classes={classes} value={cid} onChange={setCid} all={classes.length > 1 ? 'All classes' : undefined} />}
        <input type="date" className="input !w-auto" value={from} max={to} onChange={(e) => setFrom(e.target.value)} aria-label="From" /><span className="text-slate-400">→</span><input type="date" className="input !w-auto" value={to} max={todayPK()} onChange={(e) => setTo(e.target.value)} aria-label="To" />
      </div>
      {err && <Msg kind="err">{err}</Msg>}
      <div className="card overflow-hidden !p-0"><div className="overflow-x-auto"><table className="w-full"><thead><tr>{['Date', 'Class', 'Total', 'Present', 'Absent', 'Late', 'Leave', '%', 'Submitted', ''].map((h) => <th key={h} className="th">{h}</th>)}</tr></thead>
        <tbody className="divide-y divide-mint-100">{rows.length === 0 ? <tr><td className="td text-slate-500" colSpan={10}>Is muddat mein koi submitted attendance nahi.</td></tr> : rows.map((s) => (
          <tr key={s.id} className="hover:bg-mint/40"><td className="td font-medium">{fmtShort(s.date)}</td><td className="td">{cn(s.class_id)}</td><td className="td">{s.n_total}</td><td className="td text-emerald-700">{s.n_present}</td><td className="td font-bold text-red-600">{s.n_absent}</td><td className="td text-amber-600">{s.n_late}</td><td className="td text-sky-600">{s.n_leave}</td>
            <td className="td font-semibold">{pct(s.n_present, s.n_late, s.n_total)}%</td><td className="td text-xs text-slate-500">{fmtTime(s.submitted_at)}{s.correction_count > 0 && <span className="ml-1 rounded bg-amber-100 px-1.5 text-amber-700">edited</span>}</td>
            <td className="td"><button className="text-sm font-semibold text-royal hover:underline" onClick={() => view(s)}>Names</button></td></tr>))}</tbody></table></div></div>
      {rows.length >= 1000 && <Msg kind="warn">Sirf pehle 1000 records dikhaye gaye – muddat chhoti karein.</Msg>}
      <Modal wide open={!!open} onClose={() => setOpen(null)} title={open ? `${cn(open.s.class_id)} – ${fmtLong(open.s.date)}` : ''}>
        {open && !open.d ? <div className="grid h-32 place-items-center"><div className="spinner" /></div> : open?.d && <StatusLists rows={open.d.rows} date={open.s.date} className={cn(open.s.class_id)} />}
      </Modal>
    </div>
  );
}
