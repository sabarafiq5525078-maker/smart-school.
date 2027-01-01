'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Award, CheckCircle2, Download, EyeOff, FileSpreadsheet, Globe, Loader2, Printer, Save, Users } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useApp } from '@/components/AppContext';
import { useLogoUrl } from '@/components/SchoolLogo';
import { classLabel, errText, fmtDate, pctGrade } from '@/lib/exams';
import { CardData, classResultHtml, openPrintDoc, resultCardHtml } from '@/lib/examPrint';
import { downloadCSV, downloadExcel } from '@/lib/print';
import { useExamRefs } from './useExamRefs';

type Tab = 'entry' | 'class' | 'cards';
const num = (v: any) => Number(v ?? 0);
const byRoll = (a: any, b: any) => String(a.roll_no ?? '').localeCompare(String(b.roll_no ?? ''), undefined, { numeric: true }) || a.full_name.localeCompare(b.full_name);

export default function ExamResults({ classId }: { classId?: string }) {
  const { profile, school } = useApp(); const logoUrl = useLogoUrl(school?.logo_path);
  const { classes, subjects, ready, isAdmin, subjectsFor } = useExamRefs();
  const canEnter = isAdmin || profile?.role === 'teacher'; const staff = canEnter || profile?.role === 'accountant';
  const [tab, setTab] = useState<Tab>(canEnter ? 'entry' : 'cards');
  const [cls, setCls] = useState(classId || ''); const [exams, setExams] = useState<any[]>([]); const [examId, setExamId] = useState('');
  const [students, setStudents] = useState<any[]>([]); const [results, setResults] = useState<any[]>([]); const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState(''); const [err, setErr] = useState('');

  useEffect(() => {
    (async () => {
      let q = supabase.from('exams').select('id,name,class_id,exam_type,academic_year,subject_id,total_marks,passing_marks,results_published,is_published,start_date').order('start_date', { ascending: false, nullsFirst: false }).limit(1000);
      if (classId) q = q.eq('class_id', classId);
      const { data } = await q; setExams(staff ? data || [] : (data || []).filter((e: any) => e.results_published));
    })();
  }, [classId, staff]);
  const list = useMemo(() => exams.filter((e) => !cls || e.class_id === cls), [exams, cls]);
  useEffect(() => { if (!list.some((e) => e.id === examId)) setExamId(list[0]?.id || ''); }, [list, examId]);
  const exam = exams.find((e) => e.id === examId);
  const cName = classLabel(classes.find((c) => c.id === exam?.class_id));
  const sMap = useMemo(() => Object.fromEntries(subjects.map((s) => [s.id, s.name])), [subjects]);

  const loadData = useCallback(async () => {
    if (!exam) { setStudents([]); setResults([]); return; }
    setLoading(true); setErr('');
    const [st, rs] = await Promise.all([
      supabase.from('students').select('id,full_name,student_code,roll_no,father_name,status').eq('class_id', exam.class_id).limit(3000),
      supabase.from('results').select('id,student_id,subject_id,total_marks,obtained_marks,percentage,grade,result').eq('exam_id', exam.id).limit(30000),
    ]);
    if (st.error || rs.error) setErr((st.error || rs.error)!.message);
    setStudents(((st.data || []) as any[]).filter((s) => s.status === 'active' || (rs.data || []).some((r: any) => r.student_id === s.id)).sort(byRoll)); setResults(rs.data || []); setLoading(false);
  }, [exam]);
  useEffect(() => { loadData(); }, [loadData]);

  // ---- Har student ka card (position sirf staff ke liye, kyunke student/parent ko sirf apna result nazar aata hai) ----
  const cards = useMemo(() => {
    const by: Record<string, any[]> = {}; results.forEach((r) => (by[r.student_id] ||= []).push(r));
    const arr = students.filter((s) => by[s.id]?.length).map((s) => {
      const rs = by[s.id].slice().sort((a, b) => (sMap[a.subject_id] || '').localeCompare(sMap[b.subject_id] || ''));
      const total = rs.reduce((a, r) => a + num(r.total_marks), 0), obt = rs.reduce((a, r) => a + num(r.obtained_marks), 0); const pct = total ? (obt * 100) / total : 0;
      return { student: s, subjects: rs.map((r) => ({ name: sMap[r.subject_id] || 'Subject', total: num(r.total_marks), obtained: num(r.obtained_marks), pct: num(r.percentage), grade: r.grade, result: r.result })), total, obtained: obt, pct, grade: pctGrade(pct), result: rs.every((r) => r.result === 'Pass') ? 'Pass' : 'Fail' } as CardData;
    });
    if (staff) arr.forEach((c) => { c.position = 1 + arr.filter((o) => o.pct > c.pct).length; c.outOf = arr.length; });
    return arr;
  }, [students, results, sMap, staff]);

  const publish = async (on: boolean) => {
    if (!exam) return; setMsg(''); setErr('');
    if (on && !window.confirm('Result publish karne par is class ke students/parents apne result dekh sakenge. Jari rakhein?')) return;
    const { error } = await supabase.from('exams').update({ results_published: on, ...(on ? { is_published: true } : {}) }).eq('id', exam.id);
    if (error) return setErr(errText(error.message));
    setExams((p) => p.map((e) => (e.id === exam.id ? { ...e, results_published: on, is_published: on || e.is_published } : e))); setMsg(on ? 'Result publish ho gaya.' : 'Result ab students/parents ko nazar nahi aayega.');
  };

  if (!ready) return <div className="grid place-items-center py-16"><div className="spinner" /></div>;
  const tabs: [Tab, string, any][] = [...(canEnter ? [['entry', 'Marks Entry', Save] as [Tab, string, any]] : []), ...(staff ? [['class', 'Class Result', Users] as [Tab, string, any]] : []), ['cards', 'Result Cards', Award]];
  return (
    <div className="space-y-4">
      <div className="no-print card !p-3">
        <div className="flex flex-wrap items-end gap-2">
          {!classId && staff && <div className="min-w-[150px]"><label className="label">Class</label><select className="input" value={cls} onChange={(e) => setCls(e.target.value)}><option value="">All classes</option>{classes.map((c) => <option key={c.id} value={c.id}>{classLabel(c)}</option>)}</select></div>}
          <div className="min-w-[220px] flex-1"><label className="label">Examination</label><select className="input" value={examId} onChange={(e) => setExamId(e.target.value)}>{list.length === 0 && <option value="">{staff ? 'Koi examination nahi' : 'Abhi koi result publish nahi hua'}</option>}{list.map((e) => <option key={e.id} value={e.id}>{e.name} · {classLabel(classes.find((c) => c.id === e.class_id))}{e.academic_year ? ` · ${e.academic_year}` : ''}</option>)}</select></div>
          {isAdmin && exam && (exam.results_published
            ? <button className="btn btn-ghost" onClick={() => publish(false)}><EyeOff className="h-4 w-4" />Unpublish result</button>
            : <button className="btn btn-primary" onClick={() => publish(true)}><Globe className="h-4 w-4" />Publish result</button>)}
        </div>
        {exam && staff && <p className="mt-2 text-xs text-slate-500">Total <b>{num(exam.total_marks)}</b> · Passing <b>{exam.passing_marks != null ? num(exam.passing_marks) : '33%'}</b> · Result {exam.results_published ? <b className="text-emerald-600">published (students/parents dekh sakte hain)</b> : <b className="text-amber-600">abhi sirf staff ko nazar aata hai</b>}</p>}
        <div className="mt-3 flex gap-1.5 overflow-x-auto" role="tablist">{tabs.map(([k, l, I]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold ${tab === k ? 'bg-royal text-white' : 'bg-lilac text-slate-600 hover:bg-mint-100'}`}><I className="h-3.5 w-3.5" />{l}</button>)}</div>
      </div>
      {msg && <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800" role="status">{msg}</p>}
      {err && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-600" role="alert">{err}</p>}

      {!exam ? <div className="card py-14 text-center text-sm text-slate-500">{staff ? 'Pehle Examination Dashboard par examination banayein.' : 'Jab school result publish karega to yahan nazar aayega.'}</div>
        : loading ? <div className="grid place-items-center py-14"><Loader2 className="h-7 w-7 animate-spin text-royal" /></div>
        : tab === 'entry' && canEnter ? <MarksEntry exam={exam} students={students.filter((s) => s.status === 'active')} results={results} subjects={exam.subject_id ? subjects.filter((s) => s.id === exam.subject_id) : subjectsFor(exam.class_id)} onSaved={(m) => { setMsg(m); setErr(''); loadData(); }} onError={setErr} />
        : tab === 'class' && staff ? <ClassResult exam={exam} cName={cName} cards={cards} students={students} school={school?.name || ''} logoUrl={logoUrl} subjectNames={Array.from(new Set(results.map((r) => sMap[r.subject_id] || 'Subject'))).sort()} />
        : <Cards exam={exam} cName={cName} cards={cards} school={school?.name || ''} logoUrl={logoUrl} />}
    </div>
  );
}

// ------------------------------------------------------------------ Marks entry
function MarksEntry({ exam, students, results, subjects, onSaved, onError }: { exam: any; students: any[]; results: any[]; subjects: any[]; onSaved: (m: string) => void; onError: (m: string) => void }) {
  const [subject, setSubject] = useState(''); const [total, setTotal] = useState(String(num(exam.total_marks))); const [marks, setMarks] = useState<Record<string, string>>({}); const [saving, setSaving] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  useEffect(() => { setSubject((s) => (subjects.some((x) => x.id === s) ? s : subjects[0]?.id || '')); }, [subjects, exam.id]);
  useEffect(() => {
    const m: Record<string, string> = {}; let t = String(num(exam.total_marks));
    results.filter((r) => r.subject_id === subject).forEach((r) => { m[r.student_id] = String(num(r.obtained_marks)); t = String(num(r.total_marks)); });
    setMarks(m); setTotal(t);
  }, [subject, results, exam.id, exam.total_marks]);

  const T = Number(total); const need = exam.passing_marks != null && num(exam.total_marks) > 0 ? (num(exam.passing_marks) * T) / num(exam.total_marks) : T * 0.33;
  const bad = (v: string) => v !== '' && (isNaN(Number(v)) || Number(v) < 0 || Number(v) > T);
  const filled = students.filter((s) => marks[s.id] !== undefined && marks[s.id] !== '');
  const anyBad = filled.some((s) => bad(marks[s.id]));

  async function save() {
    if (!subject) return onError('Subject chunein.'); if (!(T > 0)) return onError('Total marks 0 se zyada hon.'); if (anyBad) return onError(`Marks 0 se ${T} ke darmiyan hone chahiye.`);
    if (!filled.length) return onError('Kisi student ke marks nahi likhe.');
    setSaving(true);
    const payload = filled.map((s) => ({ exam_id: exam.id, student_id: s.id, subject_id: subject, total_marks: T, obtained_marks: Number(marks[s.id]) }));
    const { error } = await supabase.from('results').upsert(payload, { onConflict: 'exam_id,student_id,subject_id' });
    setSaving(false); if (error) return onError(errText(error.message));
    onSaved(`${payload.length} students ke marks save ho gaye. Percentage, grade aur pass/fail khud calculate ho gaye.`);
  }
  const onKey = (e: React.KeyboardEvent<HTMLInputElement>) => { if (e.key !== 'Enter') return; e.preventDefault(); const all = Array.from(wrap.current?.querySelectorAll<HTMLInputElement>('input[data-mark]') || []); const i = all.indexOf(e.currentTarget); all[i + 1]?.focus(); };

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="card !p-0 overflow-hidden">
      <div className="flex flex-wrap items-end gap-3 border-b border-mint-200 p-4">
        <div className="min-w-[180px]"><label className="label">Subject</label><select className="input" value={subject} onChange={(e) => setSubject(e.target.value)}>{subjects.length === 0 && <option value="">Is class ka koi subject nahi</option>}{subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
        <div className="w-32"><label className="label">Total marks</label><input type="number" min={1} step="any" className="input" value={total} onChange={(e) => setTotal(e.target.value)} /></div>
        <div className="text-xs text-slate-500">Pass ke liye kam az kam <b className="text-navy">{Number.isFinite(need) ? Math.round(need * 100) / 100 : '—'}</b> marks · Enter dabane se agle student par jayen</div>
        <button className="btn btn-primary ml-auto" onClick={save} disabled={saving || !subject}>{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}Save marks</button>
      </div>
      <div className="overflow-x-auto" ref={wrap}><table className="w-full">
        <thead><tr><th className="th">Roll</th><th className="th">Student</th><th className="th w-36">Obtained</th><th className="th text-right">%</th><th className="th">Grade</th><th className="th">Result</th></tr></thead>
        <tbody className="divide-y divide-slate-100">
          {students.length === 0 ? <tr><td colSpan={6} className="py-10 text-center text-sm text-slate-500">Is class mein koi active student nahi.</td></tr> : students.map((s) => {
            const v = marks[s.id] ?? ''; const ok = v !== '' && !bad(v); const p = ok && T > 0 ? (Number(v) * 100) / T : null;
            return (<tr key={s.id} className="hover:bg-slate-50"><td className="td">{s.roll_no || '—'}</td><td className="td font-semibold text-navy">{s.full_name}</td>
              <td className="td"><input data-mark type="number" inputMode="decimal" min={0} max={T} step="any" value={v} onChange={(e) => setMarks({ ...marks, [s.id]: e.target.value })} onKeyDown={onKey} aria-label={`${s.full_name} marks`} className={`input !py-1.5 ${bad(v) ? '!border-red-500 !ring-2 !ring-red-200' : ''}`} /></td>
              <td className="td text-right">{p === null ? '—' : p.toFixed(1)}</td><td className="td">{p === null ? '—' : pctGrade(p)}</td>
              <td className={`td font-semibold ${ok ? (Number(v) >= need ? 'text-emerald-600' : 'text-red-600') : ''}`}>{ok ? (Number(v) >= need ? 'Pass' : 'Fail') : '—'}</td></tr>);
          })}
        </tbody></table></div>
      <p className="border-t border-slate-100 px-4 py-3 text-xs text-slate-500">Khali chhorey hue marks save nahi hote. Pehle save kiye hue marks badalne ke liye naya number likh kar dobara Save dabayein.</p>
    </motion.div>
  );
}

// ------------------------------------------------------------------ Class result
function ClassResult({ exam, cName, cards, school, logoUrl, subjectNames }: { exam: any; cName: string; cards: CardData[]; students: any[]; school: string; logoUrl: string; subjectNames: string[] }) {
  const sorted = useMemo(() => [...cards].sort((a, b) => b.pct - a.pct || a.student.full_name.localeCompare(b.student.full_name)), [cards]);
  const passed = sorted.filter((c) => c.result === 'Pass').length; const avg = sorted.length ? sorted.reduce((a, c) => a + c.pct, 0) / sorted.length : 0;
  const head = ['Position', 'Roll', 'Student', ...subjectNames, 'Total obtained', '%', 'Grade', 'Result'];
  const rows = sorted.map((c) => [c.position ?? '', c.student.roll_no || '', c.student.full_name, ...subjectNames.map((n) => { const s = c.subjects.find((x) => x.name === n); return s ? s.obtained : '—'; }), `${c.obtained}/${c.total}`, c.pct.toFixed(1), c.grade, c.result]);
  const summary: [string, string][] = [['Students', String(sorted.length)], ['Passed', String(passed)], ['Failed', String(sorted.length - passed)], ['Pass %', sorted.length ? `${Math.round((passed * 100) / sorted.length)}%` : '—'], ['Average %', avg.toFixed(1)], ['Topper', sorted[0] ? `${sorted[0].student.full_name} (${sorted[0].pct.toFixed(1)}%)` : '—']];
  const nm = `class-result-${exam.name.replace(/\W+/g, '-')}`;
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="card !p-0 overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-mint-200 p-4"><div><h2 className="text-lg font-bold text-navy">{exam.name} – {cName}</h2><p className="text-xs text-slate-500">{exam.exam_type}{exam.start_date ? ` · ${fmtDate(exam.start_date)}` : ''}</p></div>
        <div className="flex flex-wrap gap-2"><button className="btn btn-primary" disabled={!rows.length} onClick={() => openPrintDoc(`Result – ${exam.name}`, classResultHtml({ school, logoUrl, examName: exam.name, className: cName, year: exam.academic_year, subjects: subjectNames, rows, summary }), true)}><Printer className="h-4 w-4" />Print / PDF</button>
          <button className="btn btn-ghost" disabled={!rows.length} onClick={() => downloadExcel(nm, 'Result', head, rows)}><FileSpreadsheet className="h-4 w-4" />Excel</button><button className="btn btn-ghost" disabled={!rows.length} onClick={() => downloadCSV(nm, head, rows)}><Download className="h-4 w-4" />CSV</button></div></div>
      <div className="grid grid-cols-2 gap-2 p-4 sm:grid-cols-3 lg:grid-cols-6">{summary.map(([k, v]) => <div key={k} className="rounded-xl bg-lilac p-3"><div className="text-[11px] font-semibold text-slate-500">{k}</div><div className="truncate text-sm font-extrabold text-navy" title={v}>{v}</div></div>)}</div>
      <div className="overflow-x-auto"><table className="w-full"><thead><tr>{head.map((h) => <th key={h} className="th">{h}</th>)}</tr></thead>
        <tbody className="divide-y divide-slate-100">{rows.length === 0 ? <tr><td colSpan={head.length} className="py-10 text-center text-sm text-slate-500">Is examination ke abhi koi marks enter nahi hue.</td></tr> : rows.map((r, i) => <tr key={i} className="hover:bg-slate-50">{r.map((c, j) => <td key={j} className={`td ${c === 'Pass' ? 'font-semibold text-emerald-600' : c === 'Fail' ? 'font-semibold text-red-600' : ''}`}>{c}</td>)}</tr>)}</tbody></table></div>
    </motion.div>
  );
}

// ------------------------------------------------------------------ Result cards
function Cards({ exam, cName, cards, school, logoUrl }: { exam: any; cName: string; cards: CardData[]; school: string; logoUrl: string }) {
  const [sid, setSid] = useState('');
  useEffect(() => { if (!cards.some((c) => c.student.id === sid)) setSid(cards[0]?.student.id || ''); }, [cards, sid]);
  const card = cards.find((c) => c.student.id === sid);
  const one = (c: CardData) => openPrintDoc(`Result Card – ${c.student.full_name}`, resultCardHtml({ school, logoUrl, examName: exam.name, className: cName, year: exam.academic_year, card: c }));
  const all = () => openPrintDoc(`Result Cards – ${cName}`, cards.map((c) => resultCardHtml({ school, logoUrl, examName: exam.name, className: cName, year: exam.academic_year, card: c })).join(''));
  if (cards.length === 0) return <div className="card py-12 text-center text-sm text-slate-500">Is examination ke liye abhi koi result nahi.</div>;
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-3">
      <div className="no-print card !p-3 flex flex-wrap items-end gap-2">
        <div className="min-w-[220px] flex-1"><label className="label">Student</label><select className="input" value={sid} onChange={(e) => setSid(e.target.value)}>{cards.map((c) => <option key={c.student.id} value={c.student.id}>{c.student.roll_no ? `${c.student.roll_no} – ` : ''}{c.student.full_name}</option>)}</select></div>
        {card && <button className="btn btn-primary" onClick={() => one(card)}><Printer className="h-4 w-4" />Print / PDF</button>}
        {cards.length > 1 && <button className="btn btn-ghost" onClick={all}><Printer className="h-4 w-4" />Sab {cards.length} cards ek saath</button>}
      </div>
      {card && (
        <div className="card">
          <div className="flex flex-wrap items-start justify-between gap-2"><div><h2 className="text-xl font-extrabold text-navy">{card.student.full_name}</h2><p className="text-sm text-slate-500">{cName} · Roll {card.student.roll_no || '—'} · ID {card.student.student_code || '—'}</p><p className="text-sm text-slate-500">{exam.name}{exam.academic_year ? ` · ${exam.academic_year}` : ''}</p></div>
            <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-bold ${card.result === 'Pass' ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}><CheckCircle2 className="h-4 w-4" />{card.result}</span></div>
          <div className="mt-4 overflow-x-auto"><table className="w-full"><thead><tr><th className="th">Subject</th><th className="th text-right">Total</th><th className="th text-right">Obtained</th><th className="th text-right">%</th><th className="th">Grade</th><th className="th">Result</th></tr></thead>
            <tbody className="divide-y divide-slate-100">{card.subjects.map((s) => <tr key={s.name}><td className="td font-semibold text-navy">{s.name}</td><td className="td text-right">{s.total}</td><td className="td text-right">{s.obtained}</td><td className="td text-right">{s.pct.toFixed(1)}</td><td className="td">{s.grade}</td><td className={`td font-semibold ${s.result === 'Pass' ? 'text-emerald-600' : 'text-red-600'}`}>{s.result}</td></tr>)}
              <tr className="bg-lilac font-bold text-navy"><td className="td">Grand total</td><td className="td text-right">{card.total}</td><td className="td text-right">{card.obtained}</td><td className="td text-right">{card.pct.toFixed(1)}</td><td className="td">{card.grade}</td><td className="td">{card.result}</td></tr></tbody></table></div>
          {card.position && <p className="mt-3 text-sm text-slate-600">Class position: <b className="text-navy">{card.position} / {card.outOf}</b></p>}
        </div>)}
    </motion.div>
  );
}
