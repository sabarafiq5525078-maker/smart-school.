'use client';
import { useEffect, useMemo, useState } from 'react';
import { Area, AreaChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { motion } from 'framer-motion';
import { AlertTriangle, CalendarOff, CheckCircle2, ChevronLeft, ChevronRight, Clock, FileSpreadsheet, MessageCircle, Printer } from 'lucide-react';
import { useApp } from '@/components/AppContext';
import { downloadExcel } from '@/lib/print';
import { absentMessage, addDays, className, cleanErr, fmtLong, fmtTime, monthStart, pct, printReport, rpc, todayPK, useTodayDate, waLink, ST } from '@/lib/attendance';
import { LiveClock, Modal, Msg, Stat, StatusLists } from '@/components/attendance/ui';

export default function Overview({ onOpen, canOpen = true }: { onOpen: (classId: string, date: string) => void; canOpen?: boolean }) {
  const { school } = useApp(); const today = useTodayDate();
  const [picked, setPicked] = useState<string | null>(null); const date = picked && picked < today ? picked : today;
  const [sum, setSum] = useState<any>(null); const [trend, setTrend] = useState<any[]>([]); const [streaks, setStreaks] = useState<any[]>([]); const [low, setLow] = useState<any[]>([]);
  const [err, setErr] = useState(''); const [detail, setDetail] = useState<{ c: any; d: any } | null>(null); const [dErr, setDErr] = useState('');

  useEffect(() => {
    let alive = true; setErr(''); setSum(null);
    (async () => {
      try {
        const [s, t, st, rs] = await Promise.all([
          rpc('attendance_day_summary', { p_date: date }),
          rpc('attendance_trend', { p_from: addDays(date, -20), p_to: date }),
          date === today ? rpc('attendance_streaks', { p_min: 3 }) : Promise.resolve([]),
          rpc('attendance_range_summary', { p_from: monthStart(date), p_to: date, p_class: null }),
        ]);
        if (!alive) return;
        setSum(s); setTrend(t || []); setStreaks(st || []);
        setLow((rs || []).filter((r: any) => r.student_status === 'active' && r.total >= 3 && ((r.present + r.late) / r.total) * 100 < 75).sort((a: any, b: any) => (a.present + a.late) / a.total - (b.present + b.late) / b.total).slice(0, 15));
      } catch (e: any) { if (alive) setErr(e.message); }
    })();
    return () => { alive = false; };
  }, [date, today]);

  const classes: any[] = sum?.classes || [];
  const t = useMemo(() => classes.reduce((a, c) => ({ students: a.students + c.active_students, present: a.present + c.present, absent: a.absent + c.absent, late: a.late + c.late, leave: a.leave + c.leave, total: a.total + c.total, sub: a.sub + (c.submitted ? 1 : 0) }), { students: 0, present: 0, absent: 0, late: 0, leave: 0, total: 0, sub: 0 }), [classes]);
  const pending = classes.filter((c) => !c.submitted && c.active_students > 0);
  const overdue = date === today && sum?.deadline && new Date().toLocaleTimeString('en-GB', { timeZone: 'Asia/Karachi', hour12: false }) > String(sum.deadline);
  const p = pct(t.present, t.late, t.total);

  async function open(c: any) {
    setDErr(''); setDetail({ c, d: null });
    try { setDetail({ c, d: await rpc('attendance_day_detail', { p_class: c.class_id, p_date: date }) }); } catch (e: any) { setDErr(e.message); }
  }
  const head = ['Class', 'Class Teacher', 'Total', 'Present', 'Absent', 'Late', 'Leave', 'Attendance %', 'Status'];
  const data = classes.map((c) => [className(c), c.teachers || '—', c.submitted ? c.total : c.active_students, c.present, c.absent, c.late, c.leave, c.submitted ? `${pct(c.present, c.late, c.total)}%` : '—', c.submitted ? `Submitted ${fmtTime(c.submitted_at)}` : 'Pending']);
  const printAll = () => printReport({ school: school?.name || '', title: 'Complete School Attendance Report', meta: [['Date', fmtLong(date)]], summary: [['Students', t.students], ['Present', t.present, 'P'], ['Absent', t.absent, 'A'], ['Late', t.late, 'L'], ['Leave', t.leave, 'V'], ['Attendance', `${p ?? 0}%`]], headers: head, rows: data, signatures: ['Principal'] });

  return (
    <div className="space-y-4">
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0F1B3F] via-[#1D4ED8] to-[#2E5BA8] p-5 text-white shadow-glow">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><div className="text-xs font-bold uppercase tracking-[0.25em] text-white/75">Principal Dashboard · Attendance</div>
            <div className="mt-1 text-2xl font-extrabold">{fmtLong(date)}</div>
            <div className="mt-1 flex items-center gap-1.5 text-xs text-white/80"><Clock className="h-3.5 w-3.5" /><LiveClock /> · Asia/Karachi</div></div>
          <div className="no-print flex items-center gap-1.5">
            <button className="grid h-10 w-10 place-items-center rounded-xl bg-white/15 hover:bg-white/25" aria-label="Pichla din" onClick={() => setPicked(addDays(date, -1))}><ChevronLeft className="h-4 w-4" /></button>
            <input type="date" className="rounded-xl bg-white/15 px-3 py-2 text-sm text-white outline-none [color-scheme:dark]" value={date} max={todayPK()} onChange={(e) => setPicked(e.target.value && e.target.value < today ? e.target.value : null)} />
            <button className="grid h-10 w-10 place-items-center rounded-xl bg-white/15 hover:bg-white/25 disabled:opacity-40" aria-label="Agla din" disabled={date >= today} onClick={() => setPicked(addDays(date, 1) >= today ? null : addDays(date, 1))}><ChevronRight className="h-4 w-4" /></button>
          </div>
        </div>
      </div>

      {err && <Msg kind="err">{err}</Msg>}
      {!sum && !err && <div className="grid h-40 place-items-center"><div className="spinner" /></div>}
      {sum && (<>
        {!sum.school_day && <div className="card flex items-center gap-3 text-slate-600"><CalendarOff className="h-7 w-7 text-slate-400" /><span>Is din school band hai (weekend / holiday). Attendance nahi lagti.</span></div>}
        {sum.school_day && pending.length > 0 && (
          <div className={`flex flex-wrap items-center gap-3 rounded-2xl border p-4 ${overdue ? 'border-red-200 bg-red-50 text-red-800' : 'border-amber-200 bg-amber-50 text-amber-800'}`} role="alert">
            <AlertTriangle className="h-6 w-6 shrink-0" />
            <div className="min-w-0 flex-1"><b>{pending.length} class(es) ki attendance submit nahi hui{overdue ? ` (deadline ${String(sum.deadline).slice(0, 5)} guzar chuki)` : ''}:</b> {pending.map((c) => className(c)).join(', ')}</div>
          </div>)}
        {sum.school_day && pending.length === 0 && classes.length > 0 && <div className="flex items-center gap-2 rounded-2xl bg-emerald-50 p-3 text-sm font-semibold text-emerald-800"><CheckCircle2 className="h-5 w-5" />Tamam classes ki attendance submit ho chuki hai.</div>}

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
          <Stat label="Total School Students" value={t.students} tone="brand" /><Stat label="Present" value={t.present} tone="present" sub="sirf submitted classes" /><Stat label="Absent" value={t.absent} tone="absent" />
          <Stat label="Late" value={t.late} tone="late" /><Stat label="On Leave" value={t.leave} tone="leave" /><Stat label="Attendance %" value={p === null ? '—' : `${p}%`} sub={`${t.sub}/${classes.length} classes submitted`} />
        </div>

        <div className="grid gap-4 lg:grid-cols-3">
          <div className="card"><h3 className="mb-2 font-bold text-navy">School snapshot</h3>
            {t.total === 0 ? <div className="grid h-44 place-items-center text-sm text-slate-400">Abhi koi attendance submit nahi hui.</div> : (
              <div className="h-44"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={[{ n: 'Present', v: t.present }, { n: 'Absent', v: t.absent }, { n: 'Late', v: t.late }, { n: 'Leave', v: t.leave }]} dataKey="v" nameKey="n" innerRadius={44} outerRadius={70} paddingAngle={3} stroke="none">
                {['present', 'absent', 'late', 'leave'].map((k) => <Cell key={k} fill={ST[k].hex} />)}</Pie><Tooltip /></PieChart></ResponsiveContainer></div>)}
          </div>
          <div className="card lg:col-span-2"><h3 className="mb-2 font-bold text-navy">Attendance % – pichlay 3 hafte</h3>
            {trend.length === 0 ? <div className="grid h-44 place-items-center text-sm text-slate-400">Abhi data nahi.</div> : (
              <div className="h-44"><ResponsiveContainer width="100%" height="100%"><AreaChart data={trend.map((x) => ({ day: x.date.slice(5), pct: x.total ? Math.round(((x.present + x.late) / x.total) * 100) : 0 }))}><CartesianGrid strokeDasharray="3 3" stroke="rgba(37,99,235,.18)" /><XAxis dataKey="day" stroke="#94a3b8" fontSize={11} /><YAxis domain={[0, 100]} stroke="#94a3b8" fontSize={11} /><Tooltip /><Area type="monotone" dataKey="pct" stroke="#7C5CF6" fill="#06B6D4" fillOpacity={0.3} /></AreaChart></ResponsiveContainer></div>)}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-lg font-extrabold text-navy">Class-wise attendance</h3>
          <div className="no-print flex gap-2"><button className="btn btn-ghost !min-h-[38px]" onClick={printAll}><Printer className="h-4 w-4" />Print / PDF</button><button className="btn btn-ghost !min-h-[38px]" onClick={() => downloadExcel(`school-attendance-${date}`, 'School Attendance', head, data)}><FileSpreadsheet className="h-4 w-4" />Excel</button></div></div>
        {classes.length === 0 ? <Msg>Abhi koi class nahi.</Msg> : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {classes.map((c, i) => { const cp = pct(c.present, c.late, c.total); return (
              <motion.button key={c.class_id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }} onClick={() => c.submitted && open(c)} disabled={!c.submitted}
                className={`card text-left ${c.submitted ? '' : 'cursor-default'} ${!c.submitted && sum.school_day && c.active_students > 0 ? '!border-amber-300 !bg-amber-50/40' : ''}`}>
                <div className="flex items-start justify-between gap-2"><div><div className="text-lg font-extrabold text-navy">{className(c)}</div><div className="text-xs text-slate-500">{c.teachers || 'Teacher assign nahi'}</div></div>
                  {c.submitted ? <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-700">Submitted {fmtTime(c.submitted_at)}</span> : <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-700">{c.active_students ? 'Pending' : 'No students'}</span>}</div>
                {c.submitted ? (<>
                  <div className="mt-3 grid grid-cols-5 gap-1 text-center text-xs"><div><b className="block text-base text-navy">{c.total}</b>Total</div><div><b className="block text-base text-emerald-600">{c.present}</b>P</div><div><b className="block text-base text-red-600">{c.absent}</b>A</div><div><b className="block text-base text-amber-600">{c.late}</b>L</div><div><b className="block text-base text-sky-600">{c.leave}</b>Lv</div></div>
                  <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-gradient-to-r from-royal to-soft" style={{ width: `${cp ?? 0}%` }} /></div><div className="mt-1 text-right text-xs font-semibold text-royal">{cp}%</div>
                </>) : <div className="mt-3 text-sm text-slate-500">{c.active_students} active students</div>}
              </motion.button>); })}
          </div>)}

        {(streaks.length > 0 || low.length > 0) && (
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="card"><h3 className="mb-2 font-bold text-navy">Lagatar ghair-hazir (3+ din)</h3>
              {streaks.length === 0 ? <p className="text-sm text-slate-400">Koi nahi.</p> : streaks.map((s) => { const c = classes.find((x) => x.class_id === s.class_id); const wa = waLink(s.parent_contact, absentMessage(school?.name || 'School', s.full_name, date)); return (
                <div key={s.student_id} className="flex items-center gap-2 border-b border-mint-100 py-2 last:border-0"><div className="min-w-0 flex-1"><div className="truncate text-sm font-semibold text-navy">{s.full_name}</div><div className="text-xs text-slate-500">{c ? className(c) : ''} · Roll {s.roll_no || '—'}</div></div>
                  <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-bold text-red-700">{s.streak} din</span>{wa && <a href={wa} target="_blank" rel="noreferrer" aria-label="WhatsApp parent" className="grid h-8 w-8 place-items-center rounded-full bg-emerald-50 text-emerald-600"><MessageCircle className="h-4 w-4" /></a>}</div>); })}
            </div>
            <div className="card"><h3 className="mb-2 font-bold text-navy">Is mahine 75% se kam attendance</h3>
              {low.length === 0 ? <p className="text-sm text-slate-400">Koi nahi.</p> : low.map((s) => <div key={s.student_id} className="flex items-center gap-2 border-b border-mint-100 py-2 last:border-0"><div className="min-w-0 flex-1"><div className="truncate text-sm font-semibold text-navy">{s.full_name}</div><div className="text-xs text-slate-500">{s.class_name} · Roll {s.roll_no || '—'} · {s.absent} absent</div></div><span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-700">{pct(s.present, s.late, s.total)}%</span></div>)}
            </div>
          </div>)}
      </>)}

      <Modal wide open={!!detail} onClose={() => setDetail(null)} title={detail ? `${className(detail.c)} – ${fmtLong(date)}` : ''}>
        {dErr && <Msg kind="err">{dErr}</Msg>}
        {detail && !detail.d && !dErr && <div className="grid h-32 place-items-center"><div className="spinner" /></div>}
        {detail?.d && (<div className="space-y-3"><StatusLists rows={detail.d.rows} date={date} className={className(detail.c)} />
          {canOpen && <div className="flex justify-end"><button className="btn btn-primary" onClick={() => { const id = detail.c.class_id; setDetail(null); onOpen(id, date); }}>Register kholein / Edit</button></div>}</div>)}
      </Modal>
    </div>
  );
}
