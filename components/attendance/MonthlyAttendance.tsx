'use client';
import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, FileSpreadsheet, FileText, Printer } from 'lucide-react';
import { useApp } from '@/components/AppContext';
import { downloadCSV, downloadExcel } from '@/lib/print';
import { ST, STATUSES, addMonths, className, fmtMonth, monthOf, pct, printReport, rpc, sanitizeFile, todayPK } from '@/lib/attendance';
import { ClassPicker, Msg } from '@/components/attendance/ui';

const DOW = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

export default function MonthlyRegister({ classes, classId, onOpenDate }: { classes: any[]; classId?: string; onOpenDate?: (cid: string, date: string) => void }) {
  const { school } = useApp();
  const [cid, setCid] = useState(classId || (classes.length === 1 ? classes[0].id : ''));
  const [month, setMonth] = useState(monthOf(todayPK())); const [reg, setReg] = useState<any>(null); const [err, setErr] = useState(''); const [loading, setLoading] = useState(false);
  useEffect(() => { if (classId) setCid(classId); else if (!cid && classes.length === 1) setCid(classes[0].id); }, [classId, classes]); // eslint-disable-line
  useEffect(() => {
    if (!cid) { setReg(null); return; }
    let alive = true; setLoading(true); setErr('');
    rpc('attendance_register', { p_class: cid, p_month: `${month}-01` }).then((r) => alive && setReg(r)).catch((e) => alive && setErr(e.message)).finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, [cid, month]);

  const cname = className(classes.find((c) => c.id === cid));
  const days: any[] = reg?.days || [];
  const rows = useMemo(() => (reg?.students || []).map((s: any) => {
    const v = Object.values(s.cells || {}) as string[]; const n = (k: string) => v.filter((x) => x === k).length;
    return { ...s, p: n('present'), a: n('absent'), l: n('late'), lv: n('leave'), total: v.length, pc: pct(n('present'), n('late'), v.length) };
  }), [reg]);
  const dayTotals = useMemo(() => days.map((d) => { const c = (k: string) => rows.filter((r: any) => r.cells?.[d.date] === k).length; return { p: c('present'), a: c('absent') }; }), [days, rows]);
  const wd = reg?.working_days ?? 0;

  const cellText = (r: any, d: any) => { const v = r.cells?.[d.date]; return v ? ST[v].short : !d.school_day ? (d.holiday ? 'H' : 'W') : ''; };
  const head = ['#', 'Roll', 'Student Name', ...days.map((d) => String(Number(d.date.slice(8)))), 'P', 'A', 'L', 'Lv', 'Working Days', '%'];
  const data = rows.map((r: any, i: number) => [i + 1, r.roll_no || '', r.full_name, ...days.map((d) => cellText(r, d)), r.p, r.a, r.l, r.lv, wd, r.pc === null ? '' : `${r.pc}%`]);
  const file = sanitizeFile(`register-${cname}-${month}`);
  const doPrint = () => printReport({
    school: school?.name || '', title: `Monthly Attendance Register – ${cname} – ${fmtMonth(month)}`, landscape: true, raw: true, meta: [['Class', cname], ['Month', fmtMonth(month)], ['Working days', wd]],
    headers: ['#', 'Roll', 'Student Name', ...days.map((d) => `${Number(d.date.slice(8))}${DOW[d.dow]}`), 'P', 'A', 'L', 'Lv', '%'],
    rows: rows.map((r: any, i: number) => [i + 1, r.roll_no || '', r.full_name, ...days.map((d) => { const v = r.cells?.[d.date]; return { t: cellText(r, d), cls: `c ${v ? { present: 'P', absent: 'A', late: 'L', leave: 'V' }[v as string] : !d.school_day ? 'H' : ''}` }; }), r.p, r.a, r.l, r.lv, r.pc === null ? '' : `${r.pc}%`]),
  });

  return (
    <div className="space-y-3">
      <div className="no-print flex flex-wrap items-center gap-2">
        {!classId && <ClassPicker classes={classes} value={cid} onChange={setCid} />}
        <button className="btn btn-ghost !px-3" aria-label="Pichla mahina" onClick={() => setMonth(addMonths(month, -1))}><ChevronLeft className="h-4 w-4" /></button>
        <input type="month" className="input !w-auto" value={month} max={monthOf(todayPK())} onChange={(e) => e.target.value && setMonth(e.target.value)} aria-label="Month" />
        <button className="btn btn-ghost !px-3" aria-label="Agla mahina" disabled={month >= monthOf(todayPK())} onClick={() => setMonth(addMonths(month, 1))}><ChevronRight className="h-4 w-4" /></button>
        {reg && <div className="ml-auto flex gap-2"><button className="btn btn-ghost" onClick={doPrint}><Printer className="h-4 w-4" />Print / PDF</button><button className="btn btn-ghost" onClick={() => downloadExcel(file, 'Register', head, data)}><FileSpreadsheet className="h-4 w-4" />Excel</button><button className="btn btn-ghost" onClick={() => downloadCSV(file, head, data)}><FileText className="h-4 w-4" />CSV</button></div>}
      </div>
      {!cid ? <Msg>Class select karein.</Msg> : err ? <Msg kind="err">{err}</Msg> : loading || !reg ? <div className="grid h-40 place-items-center"><div className="spinner" /></div> : (<>
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <b className="text-sm text-navy">{cname} · {fmtMonth(month)}</b><span className="rounded-full bg-mint px-2.5 py-1 font-semibold text-royal">Total working days: {wd}</span>
          {STATUSES.map((s) => <span key={s.key} className={`rounded-full px-2.5 py-1 font-semibold ${s.soft} ${s.text}`}>{s.short} = {s.label}</span>)}
          <span className="rounded-full bg-slate-200 px-2.5 py-1 font-semibold text-slate-600">H = Holiday · W = Weekend</span>
        </div>
        {rows.length === 0 ? <Msg>Is class mein students nahi.</Msg> : (
          <div className="card overflow-hidden !p-0"><div className="max-h-[70vh] overflow-auto">
            <table className="min-w-full border-separate border-spacing-0 text-xs">
              <thead className="sticky top-0 z-20"><tr>
                <th className="sticky left-0 z-30 bg-lilac px-2 py-2 text-left">#</th><th className="sticky left-7 z-30 min-w-[150px] bg-lilac px-2 py-2 text-left">Student</th><th className="bg-lilac px-2 py-2">Roll</th>
                {days.map((d) => (
                  <th key={d.date} className={`min-w-[28px] px-0.5 py-1 text-center ${!d.school_day ? 'bg-slate-200 text-slate-500' : 'bg-lilac'}`}>
                    <button type="button" disabled={!onOpenDate || !d.school_day || d.date > todayPK()} onClick={() => onOpenDate?.(cid, d.date)} title={d.holiday || (d.submitted ? 'Submitted' : d.school_day ? 'Not submitted' : 'Weekend')} className="w-full disabled:cursor-default">
                      <div>{Number(d.date.slice(8))}</div><div className="text-[9px] font-normal opacity-70">{DOW[d.dow]}</div>{d.school_day && d.date <= todayPK() && <div className={`mx-auto mt-0.5 h-1 w-1 rounded-full ${d.submitted ? 'bg-emerald-500' : 'bg-amber-400'}`} />}</button></th>))}
                {['P', 'A', 'L', 'Lv', '%'].map((h) => <th key={h} className="bg-lilac px-2 py-2">{h}</th>)}
              </tr></thead>
              <tbody>
                {rows.map((r: any, i: number) => (
                  <tr key={r.id} className="hover:bg-mint/40">
                    <td className="sticky left-0 z-10 border-t border-mint-100 bg-white px-2 py-1.5 text-slate-400">{i + 1}</td>
                    <td className="sticky left-7 z-10 border-t border-mint-100 bg-white px-2 py-1.5 font-semibold text-navy">{r.full_name}{r.status !== 'active' && <span className="ml-1 rounded bg-slate-200 px-1 text-[9px] font-normal text-slate-500">{r.status}</span>}</td>
                    <td className="border-t border-mint-100 px-2 text-center">{r.roll_no || '—'}</td>
                    {days.map((d) => { const v = r.cells?.[d.date]; return <td key={d.date} className={`border-t border-mint-100 text-center font-bold ${v ? `${ST[v].soft} ${ST[v].text}` : !d.school_day ? 'bg-slate-100 text-slate-400' : ''}`}>{cellText(r, d)}</td>; })}
                    <td className="border-t border-mint-100 px-2 text-center font-bold text-emerald-700">{r.p}</td><td className="border-t border-mint-100 px-2 text-center font-bold text-red-600">{r.a}</td>
                    <td className="border-t border-mint-100 px-2 text-center font-bold text-amber-600">{r.l}</td><td className="border-t border-mint-100 px-2 text-center font-bold text-sky-600">{r.lv}</td>
                    <td className={`border-t border-mint-100 px-2 text-center font-extrabold ${r.pc !== null && r.pc < 75 ? 'text-red-600' : 'text-royal'}`}>{r.pc === null ? '—' : `${r.pc}%`}</td>
                  </tr>))}
                <tr className="bg-lilac/60 font-semibold"><td className="sticky left-0 bg-lilac" /><td className="sticky left-7 bg-lilac px-2 py-1.5">Daily Present / Absent</td><td />
                  {days.map((d, i) => <td key={d.date} className="px-0.5 text-center text-[10px]">{d.submitted ? <><span className="text-emerald-700">{dayTotals[i].p}</span><br /><span className="text-red-600">{dayTotals[i].a}</span></> : ''}</td>)}<td colSpan={5} /></tr>
              </tbody>
            </table></div></div>)}
        <p className="text-xs text-slate-500">Attendance % = (Present + Late) ÷ us student ke record kiye gaye din. 75% se kam laal rang mein. Tareekh par click karke us din ki attendance khol sakte hain.</p>
      </>)}
    </div>
  );
}
