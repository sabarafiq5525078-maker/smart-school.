'use client';
import { useParams } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { School } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useApp } from '@/components/AppContext';
import { ADMIN, FIN, MODULES, STAFF } from '@/lib/modules';
import ResourcePage from '@/components/ResourcePage';
import AttendancePage from '@/components/pages/AttendancePage';
import { ClassOverview, ClassReports } from '@/components/ClassInsights';
import ExamDashboard from '@/components/exams/ExamDashboard';
import DateSheets from '@/components/exams/DateSheets';
import PapersLibrary from '@/components/exams/PapersLibrary';
import ExamResults from '@/components/exams/ExamResults';

const TABS: [string, string][] = [['overview', 'Overview'], ['students', 'Students'], ['attendance', 'Attendance'], ['fees', 'Fees'], ['timetable', 'Timetable'], ['exams', 'Exams'], ['datesheets', 'Date Sheet'], ['papers', 'Papers'], ['marks', 'Marks & Cards'], ['results', 'Results'], ['reports', 'Reports'], ['teacher-classes', 'Teachers']];

export default function ClassPage() {
  const { id } = useParams<{ id: string }>(); const { profile, school } = useApp();
  const staff = STAFF.includes(profile.role); const canFin = FIN.includes(profile.role);
  const canPapers = [...ADMIN, 'teacher'].includes(profile.role);
  const tabs = TABS.filter(([k]) => !(k === 'fees' && !canFin) && !((k === 'overview' || k === 'reports') && !staff) && !(k === 'papers' && !canPapers));
  const [c, setC] = useState<any>(null); const [tab, setTab] = useState(staff ? 'overview' : 'students'); const [targets, setTargets] = useState<any[]>([]); const [to, setTo] = useState(''); const [msg, setMsg] = useState('');
  const fixed = useMemo(() => ({ class_id: id }), [id]);

  // Homepage ke class search se ?tab=attendance jaisa link aaye to wahi tab khule
  useEffect(() => { const t = new URLSearchParams(window.location.search).get('tab'); if (t && tabs.some(([k]) => k === t)) setTab(t); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    supabase.from('classes').select('*').eq('id', id).maybeSingle().then(({ data }) => setC(data));
    supabase.from('classes').select('id,name,section').neq('id', id).order('sort_order').then(({ data }) => setTargets(data || []));
  }, [id]);

  async function promote() {
    if (!to || !window.confirm('Is class ke saare active students naye class mein move kar diye jayenge. Jari rakhein?')) return;
    const { data, error } = await supabase.from('students').update({ class_id: to }).eq('class_id', id).eq('status', 'active').select('id');
    setMsg(error ? error.message : `${data?.length || 0} students promote/transfer ho gaye.`);
  }
  if (!c) return <div className="card">Class nahi mili (ya aap ko access nahi).</div>;
  const name = `${c.name} ${c.section}`.trim();

  return (
    <div className="space-y-4">
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#0F1B3F] to-[#1D4ED8] p-5 text-white shadow-glow">
        <School className="pointer-events-none absolute -right-4 -top-4 h-32 w-32 text-white/10" />
        <Link href="/dashboard/classes" className="text-sm text-white/80 hover:text-white">← Classes</Link>
        <h1 className="mt-1 text-2xl font-extrabold sm:text-3xl">{name}</h1>
        <p className="text-sm text-white/85">Is page par sirf {name} ka data hai – students, attendance, fees, timetable, exams, results aur reports.</p>
      </div>
      <div className="flex gap-2 overflow-x-auto pb-1" role="tablist">{tabs.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`whitespace-nowrap rounded-xl px-4 py-2 text-sm font-semibold transition ${tab === k ? 'bg-gradient-to-r from-royal to-soft text-white shadow-lg shadow-royal/30' : 'bg-white text-slate-600 hover:bg-lilac'}`}>{l}</button>)}</div>
      {tab === 'overview' ? <ClassOverview classId={id} canFin={canFin} />
        : tab === 'reports' ? <ClassReports classId={id} className={name} school={school?.name || ''} canFin={canFin} />
        : tab === 'attendance' ? <AttendancePage classId={id} />
        : tab === 'exams' ? <ExamDashboard key={id} classId={id} />
        : tab === 'datesheets' ? <DateSheets key={id} classId={id} />
        : tab === 'papers' ? <PapersLibrary key={id} classId={id} />
        : tab === 'marks' ? <ExamResults key={id} classId={id} />
        : <ResourcePage key={tab} mod={MODULES[tab]} fixed={fixed} embedded />}
      {tab === 'students' && ADMIN.includes(profile.role) && (
        <div className="card flex flex-wrap items-center gap-2"><b className="text-navy">Promote / Transfer poori class:</b>
          <select className="input !w-auto" value={to} onChange={(e) => setTo(e.target.value)}><option value="">Select new class…</option>{targets.map((t) => <option key={t.id} value={t.id}>{t.name} {t.section}</option>)}</select>
          <button className="btn btn-primary" onClick={promote}>Move students</button>{msg && <span className="text-sm">{msg}</span>}</div>)}
    </div>
  );
}
