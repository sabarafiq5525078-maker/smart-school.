'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { BookOpen, CalendarDays, CheckCircle2, Clock, Download, FileText, History, Loader2, MapPin, Pencil, Plus, Radio, Search, Trash2, Upload, User, X } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useApp } from '@/components/AppContext';
import { EXAM_TYPES, ExamStatus, STATUS_LABEL, STATUS_STYLE, classLabel, errText, examStatus, fmtDate, fmtTime, openExamFile, removeExamFile, typeColor, uploadExamFile, validateFile, yearOptions } from '@/lib/exams';
import ExamForm from './ExamForm';
import { useExamRefs } from './useExamRefs';

const PAGE = 18;
type Tab = 'all' | ExamStatus;

export default function ExamDashboard({ classId }: { classId?: string }) {
  const { profile, school } = useApp();
  const { classes, subjects, teachers, ready, isAdmin } = useExamRefs();
  const [exams, setExams] = useState<any[]>([]); const [loading, setLoading] = useState(true); const [err, setErr] = useState('');
  const [tab, setTab] = useState<Tab>('all'); const [q, setQ] = useState(''); const [type, setType] = useState(''); const [cls, setCls] = useState(classId || ''); const [year, setYear] = useState(''); const [date, setDate] = useState('');
  const [limit, setLimit] = useState(PAGE); const [form, setForm] = useState<any | null | false>(false); const [del, setDel] = useState<any | null>(null); const [hist, setHist] = useState<any | null>(null);
  const [msg, setMsg] = useState(''); const [now, setNow] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 60000); return () => clearInterval(t); }, []);
  useEffect(() => { if (classId) setCls(classId); }, [classId]);

  const load = useCallback(async () => {
    setLoading(true); setErr('');
    let query = supabase.from('exams').select('*').order('start_date', { ascending: false, nullsFirst: false }).order('created_at', { ascending: false }).limit(3000);
    if (classId) query = query.eq('class_id', classId);
    const { data, error } = await query;
    if (error) setErr(error.message); else setExams(data || []);
    setLoading(false);
  }, [classId]);
  useEffect(() => { load(); }, [load]);

  const cMap = useMemo(() => Object.fromEntries(classes.map((c) => [c.id, c])), [classes]);
  const sMap = useMemo(() => Object.fromEntries(subjects.map((s) => [s.id, s.name])), [subjects]);
  const withStatus = useMemo(() => exams.map((e) => ({ ...e, _status: examStatus(e, now) as ExamStatus })), [exams, now]);
  const counts = useMemo(() => ({ all: withStatus.length, upcoming: withStatus.filter((e) => e._status === 'upcoming').length, ongoing: withStatus.filter((e) => e._status === 'ongoing').length, completed: withStatus.filter((e) => e._status === 'completed').length, unscheduled: withStatus.filter((e) => e._status === 'unscheduled').length }), [withStatus]);
  const years = useMemo(() => yearOptions(exams.map((e) => e.academic_year)).filter((y) => exams.some((e) => e.academic_year === y)), [exams]);

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return withStatus.filter((e) => {
      if (tab !== 'all' && e._status !== tab) return false;
      if (type && e.exam_type !== type) return false;
      if (cls && e.class_id !== cls) return false;
      if (year && e.academic_year !== year) return false;
      if (date && !(e.start_date && e.start_date <= date && (e.end_date || e.start_date) >= date)) return false;
      if (!s) return true;
      const hay = [e.name, e.exam_type, classLabel(cMap[e.class_id]), sMap[e.subject_id], e.start_date, e.start_date ? fmtDate(e.start_date) : '', e.examiner_name, e.room].join(' ').toLowerCase();
      return hay.includes(s);
    }).sort((a, b) => {
      // upcoming/ongoing: qareeb wali pehle; baqi: nai pehle
      if (tab === 'upcoming' || tab === 'ongoing') return (a.start_date || '9').localeCompare(b.start_date || '9');
      return (b.start_date || '').localeCompare(a.start_date || '');
    });
  }, [withStatus, tab, type, cls, year, date, q, cMap, sMap]);
  useEffect(() => setLimit(PAGE), [tab, type, cls, year, date, q]);

  const quickUpload = async (e: any, file: File) => {
    setMsg('');
    const bad = validateFile(file); if (bad) return setMsg(bad);
    setMsg('Upload ho raha hai…');
    try {
      const path = await uploadExamFile(school.id, e.class_id, 'papers', file);
      const { error } = await supabase.from('exams').update({ question_paper_path: path }).eq('id', e.id);
      if (error) { await removeExamFile(path); throw error; }
      await supabase.from('question_papers').delete().eq('exam_id', e.id).eq('source', 'exam');
      await supabase.from('question_papers').insert({ class_id: e.class_id, subject_id: e.subject_id, exam_id: e.id, title: e.name, exam_type: e.exam_type, academic_year: e.academic_year, file_path: path, file_name: file.name, mime_type: file.type, file_size: file.size, source: 'exam' });
      if (e.question_paper_path) await removeExamFile(e.question_paper_path);
      setMsg('Question paper save ho gaya.'); load();
    } catch (x: any) { setMsg(errText(x.message || String(x))); }
  };

  const Stat = ({ id, label, n, Icon, tone }: { id: Tab; label: string; n: number; Icon: any; tone: string }) => (
    <motion.button whileHover={{ y: -3 }} whileTap={{ scale: 0.98 }} onClick={() => setTab(id)} aria-pressed={tab === id}
      className={`card flex items-center gap-3 text-left transition ${tab === id ? 'ring-2 ring-royal' : ''}`}>
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-white" style={{ background: tone }}><Icon className="h-5 w-5" /></span>
      <span><span className="block text-2xl font-extrabold text-navy">{n}</span><span className="text-xs font-semibold text-slate-500">{label}</span></span>
    </motion.button>
  );

  if (!ready) return <div className="grid place-items-center py-16"><div className="spinner" /></div>;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat id="all" label="All scheduled tests" n={counts.all} Icon={BookOpen} tone="linear-gradient(135deg,#2563EB,#60A5FA)" />
        <Stat id="upcoming" label="Upcoming" n={counts.upcoming} Icon={CalendarDays} tone="linear-gradient(135deg,#7C5CF6,#A78BFA)" />
        <Stat id="ongoing" label="Ongoing" n={counts.ongoing} Icon={Radio} tone="linear-gradient(135deg,#D97706,#FBBF24)" />
        <Stat id="completed" label="Completed" n={counts.completed} Icon={CheckCircle2} tone="linear-gradient(135deg,#059669,#34D399)" />
      </div>

      <div className="no-print card !p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[200px] flex-1"><Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" /><input className="input !pl-9" placeholder="Search by name, class, subject or date…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search examinations" /></div>
          <select className="input !w-auto" value={type} onChange={(e) => setType(e.target.value)} aria-label="Examination type"><option value="">All types</option>{EXAM_TYPES.map((t) => <option key={t}>{t}</option>)}</select>
          {!classId && <select className="input !w-auto" value={cls} onChange={(e) => setCls(e.target.value)} aria-label="Class"><option value="">All classes</option>{classes.map((c) => <option key={c.id} value={c.id}>{classLabel(c)}</option>)}</select>}
          <select className="input !w-auto" value={year} onChange={(e) => setYear(e.target.value)} aria-label="Academic year"><option value="">All years</option>{years.map((y) => <option key={y}>{y}</option>)}</select>
          <input type="date" className="input !w-auto" value={date} onChange={(e) => setDate(e.target.value)} aria-label="On date" title="Is tareekh ke exams" />
          {(q || type || year || date || (cls && !classId) || tab !== 'all') && <button className="btn btn-ghost" onClick={() => { setQ(''); setType(''); setYear(''); setDate(''); if (!classId) setCls(''); setTab('all'); }}><X className="h-4 w-4" />Clear</button>}
          {isAdmin && <button className="btn btn-primary" onClick={() => setForm(null)}><Plus className="h-4 w-4" /> Add New Examination</button>}
        </div>
        <div className="mt-3 flex gap-1.5 overflow-x-auto" role="tablist">
          {([['all', 'All'], ['upcoming', 'Upcoming'], ['ongoing', 'Ongoing'], ['completed', 'Completed / History'], ['unscheduled', 'Not scheduled']] as [Tab, string][]).map(([k, l]) => (
            <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition ${tab === k ? 'bg-royal text-white' : 'bg-lilac text-slate-600 hover:bg-mint-100'}`}>{l} <span className="opacity-70">({k === 'all' ? counts.all : counts[k as keyof typeof counts]})</span></button>))}
        </div>
      </div>

      {msg && <p className="rounded-lg bg-lilac p-3 text-sm text-navy" role="status">{msg}</p>}
      {err && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-600" role="alert">{err}</p>}

      {loading ? <div className="grid place-items-center py-16"><Loader2 className="h-7 w-7 animate-spin text-royal" /></div>
        : shown.length === 0 ? <div className="card py-14 text-center"><ClipboardListEmpty />
            <p className="mt-3 font-semibold text-navy">{exams.length === 0 ? 'Abhi koi examination nahi.' : 'Is filter ke mutabiq koi examination nahi.'}</p>
            {isAdmin && exams.length === 0 && <button className="btn btn-primary mt-4" onClick={() => setForm(null)}><Plus className="h-4 w-4" /> Add New Examination</button>}</div>
        : <>
          <motion.div layout className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <AnimatePresence initial={false}>
              {shown.slice(0, limit).map((e) => {
                const col = typeColor(e.exam_type); const cl = cMap[e.class_id];
                return (
                  <motion.article layout key={e.id} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.96 }} whileHover={{ y: -4 }} transition={{ duration: 0.2 }}
                    className="card relative flex flex-col overflow-hidden !p-0">
                    <div className="h-1.5" style={{ background: col }} />
                    <div className="flex flex-1 flex-col gap-3 p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0"><h3 className="truncate text-base font-bold text-navy" title={e.name}>{e.name}</h3>
                          <span className="mt-1 inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold text-white" style={{ background: col }}>{e.exam_type || 'Exam'}</span></div>
                        <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ${STATUS_STYLE[e._status as ExamStatus]}`}>{STATUS_LABEL[e._status as ExamStatus]}</span>
                      </div>
                      <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs text-slate-600">
                        <div className="flex items-center gap-1.5"><BookOpen className="h-3.5 w-3.5 text-royal" /><dd className="truncate">{classLabel(cl)}{e.academic_year ? ` · ${e.academic_year}` : ''}</dd></div>
                        <div className="flex items-center gap-1.5"><FileText className="h-3.5 w-3.5 text-royal" /><dd className="truncate">{e.subject_id ? sMap[e.subject_id] || 'Subject' : 'All subjects'}</dd></div>
                        <div className="flex items-center gap-1.5"><CalendarDays className="h-3.5 w-3.5 text-royal" /><dd className="truncate">{fmtDate(e.start_date)}{e.end_date && e.end_date !== e.start_date ? ` → ${fmtDate(e.end_date)}` : ''}</dd></div>
                        <div className="flex items-center gap-1.5"><Clock className="h-3.5 w-3.5 text-royal" /><dd className="truncate">{e.start_time ? `${fmtTime(e.start_time)}${e.end_time ? ' – ' + fmtTime(e.end_time) : ''}` : '—'}</dd></div>
                        <div className="flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5 text-royal" /><dd className="truncate">{e.room || '—'}</dd></div>
                        <div className="flex items-center gap-1.5"><User className="h-3.5 w-3.5 text-royal" /><dd className="truncate">{e.examiner_name || '—'}</dd></div>
                      </dl>
                      <div className="flex flex-wrap gap-1.5 text-[11px] font-semibold">
                        <span className="rounded-md bg-lilac px-2 py-1 text-navy">Total {Number(e.total_marks)}</span>
                        <span className="rounded-md bg-lilac px-2 py-1 text-navy">Pass {e.passing_marks != null ? Number(e.passing_marks) : '33%'}</span>
                        {e.duration_minutes && <span className="rounded-md bg-lilac px-2 py-1 text-navy">{e.duration_minutes} min</span>}
                        {isAdmin && <span className={`rounded-md px-2 py-1 ${e.is_published ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>{e.is_published ? 'Shared' : 'Not shared'}</span>}
                      </div>
                      {e.syllabus && <p className="line-clamp-2 text-xs text-slate-500"><b className="text-slate-600">Syllabus:</b> {e.syllabus}</p>}
                      <div className="no-print mt-auto flex flex-wrap gap-1.5 border-t border-mint-200 pt-3">
                        {e.question_paper_path && <button className="btn btn-ghost !min-h-0 !px-2.5 !py-1.5 !text-xs" onClick={() => openExamFile(e.question_paper_path, `${e.name}-paper`)}><Download className="h-3.5 w-3.5" />Paper</button>}
                        {e.date_sheet_path && <button className="btn btn-ghost !min-h-0 !px-2.5 !py-1.5 !text-xs" onClick={() => openExamFile(e.date_sheet_path, `${e.name}-datesheet`)}><Download className="h-3.5 w-3.5" />Date sheet</button>}
                        {isAdmin && <PaperPicker label={e.question_paper_path ? 'Replace' : 'Upload paper'} onFile={(f) => quickUpload(e, f)} />}
                        <button className="btn btn-ghost !min-h-0 !px-2.5 !py-1.5 !text-xs" onClick={() => setHist(e)}><History className="h-3.5 w-3.5" />History</button>
                        {isAdmin && <><button className="btn btn-ghost !min-h-0 !px-2.5 !py-1.5 !text-xs" onClick={() => setForm(e)}><Pencil className="h-3.5 w-3.5" />Edit</button>
                          <button className="btn btn-danger !min-h-0 !px-2.5 !py-1.5 !text-xs" onClick={() => setDel(e)}><Trash2 className="h-3.5 w-3.5" />Delete</button></>}
                      </div>
                    </div>
                  </motion.article>);
              })}
            </AnimatePresence>
          </motion.div>
          <div className="flex items-center justify-between text-sm text-slate-500"><span>{Math.min(limit, shown.length)} / {shown.length} examinations</span>{shown.length > limit && <button className="btn btn-ghost" onClick={() => setLimit(limit + PAGE)}>Show more</button>}</div>
        </>}

      {form !== false && <ExamForm exam={form} classes={classes} subjects={subjects} teachers={teachers} defaultClassId={classId || cls || undefined} lockClass={!!classId} onClose={() => setForm(false)} onSaved={() => { setForm(false); setMsg('Examination save ho gaya.'); load(); }} />}
      {del && <DeleteModal exam={del} onClose={() => setDel(null)} onDone={() => { setDel(null); setMsg('Examination delete ho gaya.'); load(); }} />}
      {hist && <HistoryModal exam={hist} cName={classLabel(cMap[hist.class_id])} onClose={() => setHist(null)} />}
    </div>
  );
}

function ClipboardListEmpty() { return <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-lilac text-royal"><BookOpen className="h-7 w-7" /></span>; }

function PaperPicker({ label, onFile }: { label: string; onFile: (f: File) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  return <>
    <input ref={ref} type="file" hidden accept=".pdf,image/png,image/jpeg,image/webp" onChange={(e) => { const f = e.target.files?.[0]; if (f) onFile(f); e.target.value = ''; }} />
    <button className="btn btn-ghost !min-h-0 !px-2.5 !py-1.5 !text-xs" onClick={() => ref.current?.click()}><Upload className="h-3.5 w-3.5" />{label}</button>
  </>;
}

function DeleteModal({ exam, onClose, onDone }: { exam: any; onClose: () => void; onDone: () => void }) {
  const [info, setInfo] = useState<{ results: number; sheet: number } | null>(null); const [typed, setTyped] = useState(''); const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  useEffect(() => {
    (async () => {
      const [r, s] = await Promise.all([
        supabase.from('results').select('id', { count: 'exact', head: true }).eq('exam_id', exam.id),
        supabase.from('exam_schedule').select('id', { count: 'exact', head: true }).eq('exam_id', exam.id),
      ]);
      setInfo({ results: r.count || 0, sheet: s.count || 0 });
    })();
  }, [exam.id]);
  const need = (info?.results || 0) > 0;
  async function go() {
    setBusy(true); setErr('');
    const { error } = await supabase.from('exams').delete().eq('id', exam.id);
    if (error) { setBusy(false); return setErr(errText(error.message)); }
    await removeExamFile(exam.date_sheet_path);   // question paper library mein mehfooz rehta hai (archive ke liye)
    onDone();
  }
  return (
    <div className="pop-in fixed inset-0 z-50 grid place-items-center bg-navy-900/60 p-4" onClick={onClose} role="alertdialog" aria-modal="true">
      <div className="card w-full max-w-md" onClick={(e) => e.stopPropagation()}>
        <h2 className="text-lg font-bold text-red-600">Delete examination?</h2>
        <p className="mt-2 text-sm text-slate-600"><b className="text-navy">{exam.name}</b> hamesha ke liye delete ho jayega.</p>
        {!info ? <Loader2 className="mt-3 h-5 w-5 animate-spin text-royal" /> : <ul className="mt-3 space-y-1 rounded-xl bg-red-50 p-3 text-sm text-red-700">
          <li>• {info.sheet} date sheet entries delete hongi</li><li>• <b>{info.results} students ke result/marks</b> delete honge</li>
          {exam.question_paper_path && <li className="text-slate-600">• Question paper Question Paper Library (archive) mein mehfooz rahega</li>}</ul>}
        {need && <div className="mt-3"><label className="label">Tasdeeq ke liye DELETE likhein</label><input className="input" value={typed} onChange={(e) => setTyped(e.target.value)} autoFocus /></div>}
        {err && <p className="mt-3 rounded-lg bg-red-50 p-2 text-sm text-red-600">{err}</p>}
        <div className="mt-5 flex justify-end gap-2"><button className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn !bg-red-600 !text-white hover:!bg-red-700" disabled={busy || !info || (need && typed !== 'DELETE')} onClick={go}>{busy ? 'Deleting…' : 'Yes, delete'}</button></div>
      </div>
    </div>
  );
}

function HistoryModal({ exam, cName, onClose }: { exam: any; cName: string; onClose: () => void }) {
  const [log, setLog] = useState<any[] | null>(null); const [stats, setStats] = useState<any>(null); const { profile } = useApp();
  useEffect(() => {
    (async () => {
      const { data: res } = await supabase.from('results').select('student_id,percentage,result').eq('exam_id', exam.id).limit(20000);
      const st = new Set((res || []).map((r: any) => r.student_id)); const pass = (res || []).filter((r: any) => r.result === 'Pass').length;
      setStats({ students: st.size, entries: (res || []).length, passPct: (res || []).length ? Math.round((pass * 100) / (res || []).length) : null });
      if (['school_owner', 'administrator', 'principal'].includes(profile.role)) {
        const { data } = await supabase.from('audit_logs').select('action,user_id,created_at').eq('table_name', 'exams').eq('row_id', exam.id).order('created_at', { ascending: false }).limit(100);
        const ids = Array.from(new Set((data || []).map((x: any) => x.user_id).filter(Boolean)));
        const { data: pr } = ids.length ? await supabase.from('profiles').select('id,full_name').in('id', ids) : { data: [] as any[] };
        const nm = Object.fromEntries((pr || []).map((p: any) => [p.id, p.full_name]));
        setLog((data || []).map((x: any) => ({ ...x, who: nm[x.user_id] || '—' })));
      } else setLog([]);
    })();
  }, [exam.id, profile.role]);
  const AL: Record<string, string> = { INSERT: 'Banaya gaya', UPDATE: 'Update hua', DELETE: 'Delete hua' };
  return (
    <div className="pop-in fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-navy-900/60 p-4" onClick={onClose} role="dialog" aria-modal="true">
      <div className="card my-6 w-full max-w-lg" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-2"><div><h2 className="text-lg font-bold text-navy">Examination history</h2><p className="text-sm text-slate-500">{exam.name} · {cName}</p></div><button onClick={onClose} aria-label="Close"><X /></button></div>
        <div className="mt-4 grid grid-cols-3 gap-2 text-center text-xs"><div className="rounded-xl bg-lilac p-3"><b className="block text-lg text-navy">{stats?.students ?? '…'}</b>Students ke marks</div><div className="rounded-xl bg-lilac p-3"><b className="block text-lg text-navy">{stats?.entries ?? '…'}</b>Subject entries</div><div className="rounded-xl bg-lilac p-3"><b className="block text-lg text-navy">{stats?.passPct == null ? '—' : stats.passPct + '%'}</b>Pass rate</div></div>
        <div className="mt-4 text-sm"><b className="text-navy">Activity log</b>
          {log === null ? <Loader2 className="mt-2 h-5 w-5 animate-spin text-royal" /> : log.length === 0 ? <p className="mt-1 text-slate-500">Activity log sirf owner/administrator/principal ko nazar aata hai (ya abhi koi record nahi).</p>
            : <ul className="mt-2 max-h-64 divide-y divide-mint-200 overflow-auto rounded-xl border border-mint-200">{log.map((l, i) => <li key={i} className="flex justify-between gap-2 px-3 py-2"><span><b>{AL[l.action] || l.action}</b> <span className="text-slate-500">– {l.who}</span></span><span className="shrink-0 text-xs text-slate-500">{new Date(l.created_at).toLocaleString('en-GB')}</span></li>)}</ul>}
        </div>
        <p className="mt-3 text-[11px] text-slate-400">Log mein sirf yeh darj hota hai ke kis ne kab badlaav kiya; purani aur nayi qeemat nahi.</p>
      </div>
    </div>
  );
}
