'use client';
import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { ST, addMonths, className, daysInMonth, fmtMonth, monthOf, pct, todayPK } from '@/lib/attendance';
import { Msg, MonthCalendar, Stat } from '@/components/attendance/ui';

// Parent / Student: sirf apne bachay ki attendance (database RLS yehi filter karti hai)
export default function MyAttendance() {
  const [kids, setKids] = useState<any[]>([]); const [sid, setSid] = useState(''); const [month, setMonth] = useState(monthOf(todayPK())); const [cells, setCells] = useState<Record<string, string>>({}); const [err, setErr] = useState('');
  useEffect(() => { supabase.from('students').select('id,full_name,roll_no,student_code,class_id,classes(name,section)').limit(20).then(({ data, error }) => { if (error) setErr(error.message); setKids(data || []); if (data?.[0]) setSid(data[0].id); }); }, []);
  useEffect(() => {
    if (!sid) return;
    supabase.from('attendance').select('date,status').eq('student_id', sid).gte('date', `${month}-01`).lte('date', `${month}-${String(daysInMonth(month)).padStart(2, '0')}`).limit(100)
      .then(({ data }) => setCells(Object.fromEntries((data || []).map((x: any) => [x.date, x.status]))));
  }, [sid, month]);
  const v = Object.values(cells); const n = (k: string) => v.filter((x) => x === k).length;
  return (
    <div className="space-y-4">
      <div><h1 className="text-2xl font-extrabold text-navy">Attendance</h1><p className="text-sm text-slate-500">Sirf aap ke bachay / aap ki apni attendance.</p></div>
      {err && <Msg kind="err">{err}</Msg>}
      {kids.length === 0 ? <Msg>Koi student aap ke account se link nahi hai. School office se rabta karein.</Msg> : (<>
        <div className="flex flex-wrap items-center gap-2">
          {kids.length > 1 && <select className="input !w-auto" value={sid} onChange={(e) => setSid(e.target.value)}>{kids.map((k) => <option key={k.id} value={k.id}>{k.full_name}</option>)}</select>}
          <button className="btn btn-ghost !px-3" aria-label="Pichla mahina" onClick={() => setMonth(addMonths(month, -1))}><ChevronLeft className="h-4 w-4" /></button><b className="min-w-[130px] text-center text-navy">{fmtMonth(month)}</b>
          <button className="btn btn-ghost !px-3" aria-label="Agla mahina" disabled={month >= monthOf(todayPK())} onClick={() => setMonth(addMonths(month, 1))}><ChevronRight className="h-4 w-4" /></button>
          <span className="text-sm text-slate-500">{className(kids.find((k) => k.id === sid)?.classes)}</span>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5"><Stat label="Present" value={n('present')} tone="present" /><Stat label="Absent" value={n('absent')} tone="absent" /><Stat label="Late" value={n('late')} tone="late" /><Stat label="Leave" value={n('leave')} tone="leave" /><Stat label="Attendance %" value={`${pct(n('present'), n('late'), v.length) ?? 0}%`} tone="brand" /></div>
        <div className="card"><MonthCalendar month={month} cellClass={(d) => (cells[d] ? `${ST[cells[d]].soft} border-transparent` : 'border-mint-200 bg-white')} render={(d) => cells[d] ? <span className={`text-xs font-bold ${ST[cells[d]].text}`}>{ST[cells[d]].label}</span> : null} /></div>
      </>)}
    </div>
  );
}
