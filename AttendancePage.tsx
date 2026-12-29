'use client';
import { useEffect, useMemo, useState } from 'react';
import { BarChart3, CalendarDays, CalendarRange, ClipboardCheck, History as HistoryIcon, LayoutDashboard, ScrollText, ShieldCheck, Users } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useApp } from '@/components/AppContext';
import { ADMIN } from '@/lib/modules';
import { className } from '@/lib/attendance';
import { ClassPicker, Msg, Tabs } from '@/components/attendance/ui';
import Overview from '@/components/attendance/Overview';
import MarkAttendance from '@/components/attendance/MarkAttendance';
import MonthlyRegister from '@/components/attendance/MonthlyRegister';
import Reports, { History } from '@/components/attendance/Reports';
import Students from '@/components/attendance/Students';
import MyAttendance from '@/components/attendance/MyAttendance';
import { CalendarSettings, CorrectionsLog, TeacherLogins } from '@/components/attendance/AdminTools';

// Digital Attendance Register (v4). classId diya ho to class page ke andar sirf usi class ka register chalta hai.
export default function AttendancePage({ classId }: { classId?: string }) {
  const { profile } = useApp(); const role = profile.role;
  if (role === 'parent' || role === 'student') return <MyAttendance />;
  return <Register classId={classId} />;
}

function Register({ classId }: { classId?: string }) {
  const { profile } = useApp(); const role = profile.role; const isAdmin = ADMIN.includes(role); const isTeacher = role === 'teacher';
  const [classes, setClasses] = useState<any[]>([]); const [ready, setReady] = useState(false); const [err, setErr] = useState('');
  const [tab, setTab] = useState(classId || isTeacher ? 'mark' : 'overview'); const [cid, setCid] = useState(classId || ''); const [jump, setJump] = useState<string | undefined>();

  useEffect(() => {
    (async () => {
      const { data, error } = await supabase.from('classes').select('id,name,section,sort_order').order('sort_order').order('name');
      if (error) setErr(error.message);
      let list = data || [];
      if (isTeacher) { const tc = await supabase.from('teacher_classes').select('class_id').eq('teacher_user_id', profile.id); const ids = new Set((tc.data || []).map((x: any) => x.class_id)); list = list.filter((c: any) => ids.has(c.id)); }
      if (classId) list = list.filter((c: any) => c.id === classId);
      setClasses(list); setReady(true);
      if (!classId && list.length === 1) setCid(list[0].id);
    })();
  }, [isTeacher, profile.id, classId]);

  const tabs: [string, string, React.ReactNode?][] = useMemo(() => {
    const t: [string, string, React.ReactNode?][] = [];
    if (!classId && (isAdmin || role === 'accountant')) t.push(['overview', 'Dashboard', <LayoutDashboard key="o" className="h-4 w-4" />]);
    if (isAdmin || isTeacher) t.push(['mark', 'Daily Attendance', <ClipboardCheck key="m" className="h-4 w-4" />]);
    t.push(['register', 'Monthly Register', <CalendarRange key="r" className="h-4 w-4" />], ['history', 'History', <HistoryIcon key="h" className="h-4 w-4" />], ['reports', 'Reports', <BarChart3 key="b" className="h-4 w-4" />]);
    if (isAdmin || isTeacher) t.push(['students', 'Students', <Users key="s" className="h-4 w-4" />]);
    if (isAdmin && !classId) t.push(['calendar', 'Calendar & Holidays', <CalendarDays key="c" className="h-4 w-4" />], ['logins', 'Class Teacher Logins', <ShieldCheck key="l" className="h-4 w-4" />], ['audit', 'Correction Log', <ScrollText key="a" className="h-4 w-4" />]);
    return t;
  }, [isAdmin, isTeacher, role, classId]);

  if (!ready) return <div className="grid h-40 place-items-center"><div className="spinner" /></div>;
  if (isTeacher && classes.length === 0) return <div className="space-y-3"><h1 className="text-2xl font-extrabold text-navy">Attendance Register</h1><Msg kind="warn">Aap ko abhi koi class assign nahi hui. Principal se kahein ke aap ka account kisi class se jorein.</Msg></div>;
  const cur = tabs.some(([k]) => k === tab) ? tab : tabs[0][0];
  const cname = className(classes.find((c) => c.id === cid));
  const openClass = (c: string, d?: string) => { setCid(c); setJump(d); setTab('mark'); window.scrollTo({ top: 0, behavior: 'smooth' }); };

  return (
    <div className="space-y-4">
      {!classId && <div><h1 className="text-2xl font-extrabold text-navy">Digital Attendance Register</h1><p className="text-sm text-slate-500">{isTeacher ? 'Apni class ki roz ki attendance lagayein aur Submit dabayein.' : 'Poore school ki attendance – class-wise register, reports aur monitoring.'}</p></div>}
      {err && <Msg kind="err">{err}</Msg>}
      <Tabs tabs={tabs} value={cur} onChange={setTab} />

      {cur === 'overview' && <Overview onOpen={openClass} canOpen={isAdmin} />}
      {cur === 'mark' && (<div className="space-y-3">
        {!classId && classes.length > 1 && <ClassPicker classes={classes} value={cid} onChange={(v) => { setCid(v); setJump(undefined); }} />}
        {cid ? <MarkAttendance key={`${cid}:${jump || ''}`} classId={cid} cname={cname} initialDate={jump} /> : <Msg>Attendance lagane ke liye class select karein.</Msg>}</div>)}
      {cur === 'register' && <MonthlyRegister classes={classes} classId={classId} onOpenDate={(c, d) => openClass(c, d)} />}
      {cur === 'history' && <History classes={classes} classId={classId} />}
      {cur === 'reports' && <Reports classes={classes} classId={classId} isOffice={isAdmin || role === 'accountant'} />}
      {cur === 'students' && <Students classes={classes} classId={classId} />}
      {cur === 'calendar' && <CalendarSettings />}
      {cur === 'logins' && <TeacherLogins classes={classes} />}
      {cur === 'audit' && <CorrectionsLog classes={classes} />}
    </div>
  );
}
