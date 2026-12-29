'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { CalendarPlus, Copy, Download, Eye, EyeOff, Loader2, MessageCircle, Pencil, Plus, Printer, Send, Trash2, X } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useApp } from '@/components/AppContext';
import { useLogoUrl } from '@/components/SchoolLogo';
import { classLabel, dayName, errText, fmtDate, fmtTime, hhmm, openExamFile, todayISO, typeColor } from '@/lib/exams';
import { dateSheetHtml, dateSheetText, openPrintDoc } from '@/lib/examPrint';
import { downloadCSV } from '@/lib/print';
import ExamForm from './ExamForm';
import { useExamRefs } from './useExamRefs';

type Row = { id?: string; subject_id: string; exam_date: string; start_time: string; end_time: string; room: string; invigilator: string; notes: string };
const blank = (e?: any): Row => ({ subject_id: '', exam_date: e?.start_date || '', start_time: hhmm(e?.start_time), end_time: hhmm(e?.end_time), room: e?.room || '', invigilator: '', notes: '' });
const toMin = (t: string) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };

export default function DateSheets({ classId }: { classId?: string }) {
  const { school } = useApp(); const logoUrl = useLogoUrl(school?.logo_path);
  const { classes, subjects, teachers, ready, isAdmin, subjectsFor } = useExamRefs();
  const [cls, setCls] = useState(classId || ''); const [exams, setExams] = useState<any[]>([]); const [sel, setSel] = useState(''); const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true); const [loadingRows, setLoadingRows] = useState(false); const [msg, setMsg] = useState(''); const [err, setErr] = useState('');
  const [edit, setEdit] = useState<Row | null>(null); const [saving, setSaving] = useState(false); const [newExam, setNewExam] = useState(false); const [shareOpen, setShareOpen] = useState(false);

  const loadExams = useCallback(async (keep?: string) => {
    let q = supabase.from('exams').select('*').order('start_date', { ascending: false, nullsFirst: false }).order('created_at', { ascending: false }).limit(1000);
    if (classId) q = q.eq('class_id', classId);
    const { data, error } = await q; if (error) setErr(error.message);
    setExams(data || []); setLoading(false);
    const want = keep || new URLSearchParams(window.location.search).get('exam') || '';
    if (want && (data || []).some((e: any) => e.id === want)) setSel(want);
  }, [classId]);
  useEffect(() => { loadExams(); }, [loadExams]);

  const list = useMemo(() => exams.filter((e) => !cls || e.class_id === cls), [exams, cls]);
  useEffect(() => { if (!list.some((e) => e.id === sel)) setSel(list[0]?.id || ''); }, [list, sel]);
  const exam = useMemo(() => exams.find((e) => e.id === sel), [exams, sel]);
  const cObj = classes.find((c) => c.id === exam?.class_id); const cName = classLabel(cObj);
  const sMap = useMemo(() => Object.fromEntries(subjects.map((s) => [s.id, s.name])), [subjects]);

  const loadRows = useCallback(async () => {
    if (!sel) return setRows([]);
    setLoadingRows(true);
    const { data, error } = await supabase.from('exam_schedule').select('*').eq('exam_id', sel).order('exam_date').order('start_time', { nullsFirst: true });
    if (error) setErr(error.message); setRows(data || []); setLoadingRows(false);
  }, [sel]);
  useEffect(() => { loadRows(); }, [loadRows]);

  // Chhapne/share ke liye rows (single-subject test ki date sheet khali ho to us ki apni entry)
  const sheet = useMemo(() => {
    const r = rows.map((x) => ({ exam_date: x.exam_date, start_time: x.start_time, end_time: x.end_time, subject: sMap[x.subject_id] || '—', room: x.room, invigilator: x.invigilator, notes: x.notes }));
    if (!r.length && exam?.subject_id && exam.start_date) r.push({ exam_date: exam.start_date, start_time: exam.start_time, end_time: exam.end_time, subject: sMap[exam.subject_id] || '—', room: exam.room, invigilator: exam.examiner_name, notes: null });
    return r;
  }, [rows, exam, sMap]);

  async function saveRow(e: React.FormEvent) {
    e.preventDefault(); if (!edit || !exam) return; setErr(''); setMsg('');
    if (!edit.subject_id) return setErr('Subject chunein.'); if (!edit.exam_date) return setErr('Date chunein.');
    if (edit.start_time && edit.end_time && edit.end_time <= edit.start_time) return setErr('Ending time starting time ke baad ka hona chahiye.');
    // clash: usi class ke doosre paper se waqt takrana
    const clash = rows.find((r) => {
      if (r.id === edit.id || r.exam_date !== edit.exam_date || !r.start_time || !edit.start_time) return false;
      const rs = toMin(hhmm(r.start_time)), re = r.end_time ? toMin(hhmm(r.end_time)) : rs + 1;
      const es = toMin(edit.start_time), ee = edit.end_time ? toMin(edit.end_time) : es + 1;
      return es < re && rs < ee;
    });
    if (clash && !window.confirm(`${sMap[clash.subject_id] || 'Doosre subject'} ka paper isi din (${fmtDate(clash.exam_date)}) is waqt se takra raha hai. Phir bhi save karein?`)) return;
    setSaving(true);
    const p: any = { exam_id: exam.id, subject_id: edit.subject_id, exam_date: edit.exam_date, start_time: edit.start_time || null, end_time: edit.end_time || null, room: edit.room.trim() || null, invigilator: edit.invigilator.trim() || null, notes: edit.notes.trim() || null };
    const r = edit.id ? await supabase.from('exam_schedule').update(p).eq('id', edit.id) : await supabase.from('exam_schedule').insert({ ...p, class_id: exam.class_id });
    setSaving(false);
    if (r.error) return setErr(r.error.message.includes('duplicate key') ? 'Is subject ki date sheet entry pehle se mojood hai. Usay Edit karein.' : errText(r.error.message));
    setEdit(null); setMsg('Date sheet save ho gayi.'); loadRows();
  }
  async function delRow(r: any) {
    if (!window.confirm(`${sMap[r.subject_id] || 'Yeh'} ki entry delete karein?`)) return;
    const { error } = await supabase.from('exam_schedule').delete().eq('id', r.id); if (error) setErr(errText(error.message)); else loadRows();
  }
  async function addAll() {
    if (!exam) return; const have = new Set(rows.map((r) => r.subject_id)); const todo = subjectsFor(exam.class_id).filter((s) => !have.has(s.id));
    if (!todo.length) return setMsg('Is class ke tamam subjects date sheet mein pehle se hain.');
    if (!window.confirm(`${todo.length} subjects ki entries ban jayengi (ek din mein ek paper, itwar chhor kar). Dates baad mein edit ho sakti hain. Jari rakhein?`)) return;
    const d = new Date((exam.start_date || todayISO()) + 'T00:00:00'); const out: any[] = [];
    for (const s of todo) { while (d.getDay() === 0) d.setDate(d.getDate() + 1); out.push({ exam_id: exam.id, class_id: exam.class_id, subject_id: s.id, exam_date: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, start_time: exam.start_time, end_time: exam.end_time, room: exam.room }); d.setDate(d.getDate() + 1); }
    const { error } = await supabase.from('exam_schedule').insert(out); if (error) setErr(errText(error.message)); else { setMsg(`${out.length} entries ban gayin. Ab dates apne mutabiq badlein.`); loadRows(); }
  }

  const print = () => exam && openPrintDoc(`Date Sheet – ${exam.name}`, dateSheetHtml({ school: school?.name || '', logoUrl, examName: exam.name, examType: exam.exam_type, className: cName, year: exam.academic_year, rows: sheet, instructions: exam.instructions }));
  const csv = () => exam && downloadCSV(`date-sheet-${exam.name.replace(/\W+/g, '-')}`, ['Date', 'Day', 'Subject', 'Start', 'End', 'Room', 'Invigilator'], sheet.map((r) => [r.exam_date, dayName(r.exam_date), r.subject, hhmm(r.start_time), hhmm(r.end_time), r.room || '', r.invigilator || '']));
  const text = () => dateSheetText({ school: school?.name || '', examName: exam.name, className: cName, rows: sheet });

  async function publish(on: boolean) {
    if (!exam) return; setShareOpen(false); setErr(''); setMsg('');
    const { error } = await supabase.from('exams').update({ is_published: on, shared_at: on ? new Date().toISOString() : exam.shared_at }).eq('id', exam.id);
    if (error) return setErr(errText(error.message));
    if (on) {
      const [st, tc] = await Promise.all([supabase.from('students').select('user_id,parent_user_id').eq('class_id', exam.class_id).eq('status', 'active').limit(3000), supabase.from('teacher_classes').select('teacher_user_id').eq('class_id', exam.class_id)]);
      const ids = new Set<string>(); (st.data || []).forEach((s: any) => { if (s.user_id) ids.add(s.user_id); if (s.parent_user_id) ids.add(s.parent_user_id); }); (tc.data || []).forEach((t: any) => ids.add(t.teacher_user_id));
      const rowsN = Array.from(ids).map((u) => ({ user_id: u, title: `Date sheet: ${exam.name} (${cName})`, message: `${exam.name} ki date sheet jari ho gayi hai. Dashboard → Examination → Date Sheets mein dekhein.` }));
      for (let i = 0; i < rowsN.length; i += 200) { const { error: ne } = await supabase.from('notifications').insert(rowsN.slice(i, i + 200)); if (ne) { setMsg(`Date sheet share ho gayi, magar notification nahi ja saki: ${ne.message}`); loadExams(exam.id); return; } }
      setMsg(`Date sheet ${cName} ke students/parents aur teachers ke saath share ho gayi (${rowsN.length} notifications). Sirf is class ko nazar aati hai.`);
    } else setMsg('Date sheet ab students/parents ko nazar nahi aayegi.');
    loadExams(exam.id);
  }

  if (!ready || loading) return <div className="grid place-items-center py-16"><div className="spinner" /></div>;
  const inp = 'input';
  return (
    <div className="space-y-4">
      <div className="no-print card !p-3"><div className="flex flex-wrap items-end gap-2">
        {!classId && <div className="min-w-[150px]"><label className="label">Class</label><select className="input" value={cls} onChange={(e) => setCls(e.target.value)}><option value="">All classes</option>{classes.map((c) => <option key={c.id} value={c.id}>{classLabel(c)}</option>)}</select></div>}
        <div className="min-w-[220px] flex-1"><label className="label">Examination</label><select className="input" value={sel} onChange={(e) => setSel(e.target.value)}>{list.length === 0 && <option value="">Koi examination nahi</option>}{list.map((e) => <option key={e.id} value={e.id}>{e.name} · {classLabel(classes.find((c) => c.id === e.class_id))}{e.academic_year ? ` · ${e.academic_year}` : ''}</option>)}</select></div>
        {isAdmin && <button className="btn btn-primary" onClick={() => setNewExam(true)}><CalendarPlus className="h-4 w-4" /> New date sheet</button>}
      </div></div>

      {msg && <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800" role="status">{msg}</p>}
      {err && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-600" role="alert">{err}</p>}

      {!exam ? <div className="card py-14 text-center text-sm text-slate-500">{isAdmin ? 'Date sheet banane ke liye pehle "New date sheet" (examination) banayein.' : 'Abhi koi date sheet share nahi hui.'}</div> : (
        <motion.div key={exam.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="card !p-0 overflow-hidden">
          <div className="h-1.5" style={{ background: typeColor(exam.exam_type) }} />
          <div className="flex flex-wrap items-start justify-between gap-3 p-4">
            <div><h2 className="text-lg font-bold text-navy">{exam.name}</h2><p className="text-sm text-slate-500">{cName} · {exam.exam_type}{exam.academic_year ? ` · ${exam.academic_year}` : ''}</p>
              {isAdmin && <span className={`mt-1 inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${exam.is_published ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>{exam.is_published ? 'Shared with students & teachers' : 'Not shared yet'}</span>}</div>
            <div className="no-print flex flex-wrap gap-2">
              <button className="btn btn-ghost" onClick={print} disabled={!sheet.length}><Printer className="h-4 w-4" />Print / PDF</button>
              <button className="btn btn-ghost" onClick={csv} disabled={!sheet.length}><Download className="h-4 w-4" />CSV</button>
              {exam.date_sheet_path && <button className="btn btn-ghost" onClick={() => openExamFile(exam.date_sheet_path, `${exam.name}-datesheet`)}><Download className="h-4 w-4" />Uploaded file</button>}
              {isAdmin && <div className="relative"><button className="btn btn-primary" onClick={() => setShareOpen(!shareOpen)} aria-expanded={shareOpen}><Send className="h-4 w-4" />Share</button>
                {shareOpen && <><div className="fixed inset-0 z-30" onClick={() => setShareOpen(false)} /><div className="absolute right-0 z-40 mt-2 w-72 overflow-hidden rounded-2xl border border-mint-200 bg-white p-1.5 text-sm shadow-2xl">
                  <button className="flex w-full items-start gap-2 rounded-xl px-3 py-2.5 text-left hover:bg-lilac" onClick={() => publish(true)}><Eye className="mt-0.5 h-4 w-4 text-royal" /><span><b className="text-navy">{exam.is_published ? 'Dobara notify karein' : 'Students, parents & teachers ko dikhayein'}</b><br /><span className="text-xs text-slate-500">Sirf {cName} ke logon ko notification jati hai.</span></span></button>
                  {exam.is_published && <button className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left hover:bg-lilac" onClick={() => publish(false)}><EyeOff className="h-4 w-4 text-slate-500" />Sharing band karein</button>}
                  <a className="flex items-center gap-2 rounded-xl px-3 py-2.5 hover:bg-lilac" target="_blank" rel="noopener noreferrer" href={`https://wa.me/?text=${encodeURIComponent(text())}`} onClick={() => setShareOpen(false)}><MessageCircle className="h-4 w-4 text-emerald-600" />WhatsApp par bhejein</a>
                  <button className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left hover:bg-lilac" onClick={async () => { try { await navigator.clipboard.writeText(text()); setMsg('Date sheet ka text copy ho gaya.'); } catch { setErr('Copy nahi ho saka.'); } setShareOpen(false); }}><Copy className="h-4 w-4 text-slate-500" />Text copy karein</button></div></>}</div>}
            </div>
          </div>

          <div className="overflow-x-auto"><table className="w-full">
            <thead><tr><th className="th">#</th><th className="th">Date</th><th className="th">Day</th><th className="th">Subject</th><th className="th">Time</th><th className="th">Room</th><th className="th">Invigilator</th>{isAdmin && <th className="th no-print">Actions</th>}</tr></thead>
            <tbody className="divide-y divide-slate-100">
              {loadingRows ? <tr><td colSpan={8} className="py-10 text-center"><Loader2 className="mx-auto h-5 w-5 animate-spin text-royal" /></td></tr>
                : sheet.length === 0 ? <tr><td colSpan={8} className="py-10 text-center text-sm text-slate-500">Abhi date sheet khali hai.{isAdmin && ' Neeche "Add subject" se entries dalein.'}</td></tr>
                : (rows.length ? rows : sheet).map((r: any, i: number) => rows.length ? (
                  <tr key={r.id} className="hover:bg-slate-50"><td className="td">{i + 1}</td><td className="td">{fmtDate(r.exam_date)}</td><td className="td">{dayName(r.exam_date)}</td><td className="td font-semibold text-navy">{sMap[r.subject_id] || '—'}</td>
                    <td className="td">{r.start_time ? `${fmtTime(r.start_time)}${r.end_time ? ' – ' + fmtTime(r.end_time) : ''}` : '—'}</td><td className="td">{r.room || '—'}</td><td className="td">{r.invigilator || '—'}</td>
                    {isAdmin && <td className="td no-print"><div className="flex gap-1.5"><button className="btn btn-ghost !min-h-0 !px-2 !py-1.5" aria-label="Edit" onClick={() => setEdit({ id: r.id, subject_id: r.subject_id, exam_date: r.exam_date, start_time: hhmm(r.start_time), end_time: hhmm(r.end_time), room: r.room || '', invigilator: r.invigilator || '', notes: r.notes || '' })}><Pencil className="h-3.5 w-3.5" /></button><button className="btn btn-danger !min-h-0 !px-2 !py-1.5" aria-label="Delete" onClick={() => delRow(r)}><Trash2 className="h-3.5 w-3.5" /></button></div></td>}
                  </tr>) : (
                  <tr key={i}><td className="td">{i + 1}</td><td className="td">{fmtDate(r.exam_date)}</td><td className="td">{dayName(r.exam_date)}</td><td className="td font-semibold text-navy">{r.subject}</td><td className="td">{r.start_time ? `${fmtTime(r.start_time)}${r.end_time ? ' – ' + fmtTime(r.end_time) : ''}` : '—'}</td><td className="td">{r.room || '—'}</td><td className="td">{r.invigilator || '—'}</td>{isAdmin && <td className="td no-print text-xs text-slate-400">Exam ki apni entry</td>}</tr>))}
            </tbody></table></div>

          {isAdmin && <div className="no-print flex flex-wrap items-center gap-2 border-t border-mint-200 p-4">
            <button className="btn btn-primary" onClick={() => setEdit(blank(exam))}><Plus className="h-4 w-4" />Add subject</button>
            <button className="btn btn-ghost" onClick={addAll}>Add all class subjects</button>
            <span className="text-xs text-slate-500">Date sheet {cName} ke subjects ke liye hi ban sakti hai.</span></div>}
        </motion.div>)}

      {edit && exam && (
        <div className="pop-in fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-navy-900/60 p-4" onClick={() => setEdit(null)} role="dialog" aria-modal="true">
          <form onSubmit={saveRow} onClick={(e) => e.stopPropagation()} className="card my-6 w-full max-w-xl">
            <div className="mb-4 flex items-center justify-between"><h2 className="text-lg font-bold text-navy">{edit.id ? 'Edit' : 'Add'} date sheet entry</h2><button type="button" onClick={() => setEdit(null)} aria-label="Close"><X /></button></div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2"><label className="label">Subject *</label><select className={inp} value={edit.subject_id} onChange={(e) => setEdit({ ...edit, subject_id: e.target.value })} required disabled={!!edit.id}><option value="">Select…</option>{subjectsFor(exam.class_id).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
              <div><label className="label">Date *</label><input type="date" className={inp} value={edit.exam_date} onChange={(e) => setEdit({ ...edit, exam_date: e.target.value })} required /></div>
              <div><label className="label">Room</label><input className={inp} value={edit.room} onChange={(e) => setEdit({ ...edit, room: e.target.value })} /></div>
              <div><label className="label">Starting time</label><input type="time" className={inp} value={edit.start_time} onChange={(e) => setEdit({ ...edit, start_time: e.target.value })} /></div>
              <div><label className="label">Ending time</label><input type="time" className={inp} value={edit.end_time} onChange={(e) => setEdit({ ...edit, end_time: e.target.value })} /></div>
              <div className="sm:col-span-2"><label className="label">Invigilator / Teacher</label><input className={inp} list="ds-teachers" value={edit.invigilator} onChange={(e) => setEdit({ ...edit, invigilator: e.target.value })} /><datalist id="ds-teachers">{teachers.map((t) => <option key={t} value={t} />)}</datalist></div>
            </div>
            {err && <p className="mt-3 rounded-lg bg-red-50 p-2 text-sm text-red-600" role="alert">{err}</p>}
            <div className="mt-5 flex justify-end gap-2"><button type="button" className="btn btn-ghost" onClick={() => setEdit(null)}>Cancel</button><button className="btn btn-primary" disabled={saving}>{saving ? 'Saving…' : 'Save'}</button></div>
          </form>
        </div>)}
      {newExam && <ExamForm classes={classes} subjects={subjects} teachers={teachers} defaultClassId={classId || cls || undefined} lockClass={!!classId} onClose={() => setNewExam(false)} onSaved={(id) => { setNewExam(false); setMsg('Examination ban gaya. Ab subject-wise dates dalein.'); setCls((c) => c); loadExams(id); }} />}
    </div>
  );
}
