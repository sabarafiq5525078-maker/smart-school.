'use client';
import { useMemo, useState } from 'react';
import { FileText, Loader2, Trash2, Upload, X } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useApp } from '@/components/AppContext';
import { EXAM_TYPES, classLabel, currentAcademicYear, errText, hhmm, removeExamFile, uploadExamFile, validateFile, yearOptions } from '@/lib/exams';
import type { Cls, Subj } from './useExamRefs';

type Props = { exam?: any | null; classes: Cls[]; subjects: Subj[]; teachers: string[]; defaultClassId?: string; lockClass?: boolean; onClose: () => void; onSaved: (id: string) => void };

const minutes = (a?: string, b?: string) => { if (!a || !b) return ''; const [h1, m1] = a.split(':').map(Number), [h2, m2] = b.split(':').map(Number); const d = h2 * 60 + m2 - (h1 * 60 + m1); return d > 0 ? String(d) : ''; };

export default function ExamForm({ exam, classes, subjects, teachers, defaultClassId, lockClass, onClose, onSaved }: Props) {
  const { school } = useApp(); const edit = !!exam;
  const [f, setF] = useState<any>(() => ({
    name: exam?.name || '', exam_type: exam?.exam_type || '', academic_year: exam?.academic_year || currentAcademicYear(),
    class_id: exam?.class_id || defaultClassId || '', subject_id: exam?.subject_id || '', start_date: exam?.start_date || '', end_date: exam?.end_date || '',
    start_time: hhmm(exam?.start_time), end_time: hhmm(exam?.end_time), total_marks: exam?.total_marks ?? 100, passing_marks: exam?.passing_marks ?? '',
    duration_minutes: exam?.duration_minutes ?? '', room: exam?.room || '', examiner_name: exam?.examiner_name || '', syllabus: exam?.syllabus || '',
    instructions: exam?.instructions || '', notes: exam?.notes || '', is_published: !!exam?.is_published,
  }));
  const [paper, setPaper] = useState<File | null>(null); const [sheet, setSheet] = useState<File | null>(null);
  const [dropPaper, setDropPaper] = useState(false); const [dropSheet, setDropSheet] = useState(false);
  const [durAuto, setDurAuto] = useState(!exam?.duration_minutes);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const set = (k: string, v: any) => setF((p: any) => {
    const n = { ...p, [k]: v };
    if (k === 'class_id' && p.subject_id && !subjects.some((s) => s.id === p.subject_id && (!s.class_id || s.class_id === v))) n.subject_id = '';
    if ((k === 'start_time' || k === 'end_time') && durAuto) n.duration_minutes = minutes(n.start_time, n.end_time);
    return n;
  });
  const cls = classes.find((c) => c.id === f.class_id);
  const subs = useMemo(() => subjects.filter((s) => !s.class_id || s.class_id === f.class_id), [subjects, f.class_id]);
  const years = useMemo(() => yearOptions([exam?.academic_year]), [exam]);
  const types = useMemo(() => (exam?.exam_type && !(EXAM_TYPES as readonly string[]).includes(exam.exam_type) ? [exam.exam_type, ...EXAM_TYPES] : [...EXAM_TYPES]), [exam]);

  const pick = (setter: (x: File | null) => void) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]; if (!file) return; const bad = validateFile(file);
    if (bad) { setErr(bad); e.target.value = ''; return; } setErr(''); setter(file);
  };

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setErr('');
    const total = Number(f.total_marks); const pass = f.passing_marks === '' ? null : Number(f.passing_marks);
    if (!f.name.trim()) return setErr('Examination ka naam likhein.');
    if (!f.exam_type) return setErr('Examination type chunein.');
    if (!f.class_id) return setErr('Class chunein.');
    if (!(total > 0)) return setErr('Total marks 0 se zyada hone chahiye.');
    if (pass !== null && (pass < 0 || pass > total)) return setErr('Passing marks total marks se zyada nahi ho sakte.');
    if (f.start_time && f.end_time && f.end_time <= f.start_time) return setErr('Ending time starting time ke baad ka hona chahiye.');
    if (f.start_date && f.end_date && f.end_date < f.start_date) return setErr('End date start date se pehle nahi ho sakti.');
    setBusy(true);
    const uploaded: string[] = [];
    try {
      let paperPath: string | null = exam?.question_paper_path || null; let sheetPath: string | null = exam?.date_sheet_path || null;
      if (paper) { paperPath = await uploadExamFile(school.id, f.class_id, 'papers', paper); uploaded.push(paperPath); } else if (dropPaper) paperPath = null;
      if (sheet) { sheetPath = await uploadExamFile(school.id, f.class_id, 'datesheets', sheet); uploaded.push(sheetPath); } else if (dropSheet) sheetPath = null;
      const nul = (v: any) => (v === '' || v === undefined ? null : v);
      const payload: any = {
        name: f.name.trim(), exam_type: f.exam_type, academic_year: nul(f.academic_year), subject_id: nul(f.subject_id), start_date: nul(f.start_date), end_date: nul(f.end_date),
        start_time: nul(f.start_time), end_time: nul(f.end_time), total_marks: total, passing_marks: pass, duration_minutes: f.duration_minutes === '' ? null : Number(f.duration_minutes),
        room: nul(f.room?.trim()), examiner_name: nul(f.examiner_name?.trim()), syllabus: nul(f.syllabus?.trim()), instructions: nul(f.instructions?.trim()), notes: nul(f.notes?.trim()),
        question_paper_path: paperPath, date_sheet_path: sheetPath, is_published: !!f.is_published,
      };
      if (f.is_published && !exam?.is_published) payload.shared_at = new Date().toISOString();
      let id = exam?.id as string;
      if (edit) { const { error } = await supabase.from('exams').update(payload).eq('id', id); if (error) throw error; }
      else { const { data, error } = await supabase.from('exams').insert({ ...payload, class_id: f.class_id }).select('id').single(); if (error) throw error; id = data.id; }
      // purani files ab hata sakte hain (update kamyab ho chuka)
      if (edit) { if (exam.question_paper_path && exam.question_paper_path !== paperPath) await removeExamFile(exam.question_paper_path); if (exam.date_sheet_path && exam.date_sheet_path !== sheetPath) await removeExamFile(exam.date_sheet_path); }
      // Question paper library se sync (source='exam')
      if (paperPath !== (exam?.question_paper_path || null)) {
        await supabase.from('question_papers').delete().eq('exam_id', id).eq('source', 'exam');
        if (paperPath && paper) {
          const sn = subs.find((s) => s.id === f.subject_id)?.name;
          const { error: pe } = await supabase.from('question_papers').insert({ class_id: f.class_id, subject_id: nul(f.subject_id), exam_id: id, title: `${f.name.trim()}${sn ? ' – ' + sn : ''}`, exam_type: f.exam_type, academic_year: nul(f.academic_year), file_path: paperPath, file_name: paper.name, mime_type: paper.type, file_size: paper.size, source: 'exam' });
          if (pe) console.warn('paper library sync:', pe.message);
        }
      }
      onSaved(id);
    } catch (ex: any) {
      for (const p of uploaded) await removeExamFile(p);
      setErr(errText(ex?.message || String(ex)));
    }
    setBusy(false);
  }

  const L = (t: string, req?: boolean) => <label className="label">{t}{req && ' *'}</label>;
  const FileRow = ({ label, current, file, drop, setDrop, onPick }: any) => (
    <div className="rounded-xl border border-dashed border-mint-300 bg-mint/40 p-3">
      <div className="mb-1 text-xs font-semibold text-slate-600">{label} <span className="font-normal text-slate-400">(PDF / PNG / JPG, max 10MB)</span></div>
      {current && !drop && !file && <div className="mb-2 flex items-center gap-2 text-sm text-navy"><FileText className="h-4 w-4 text-royal" /><span className="truncate">{String(current).split('/').pop()?.replace(/^\d+-/, '')}</span><button type="button" onClick={() => setDrop(true)} className="ml-auto inline-flex items-center gap-1 text-xs text-red-600"><Trash2 className="h-3.5 w-3.5" />Remove</button></div>}
      {drop && <p className="mb-2 text-xs text-amber-700">Save karne par purani file hata di jayegi. <button type="button" className="underline" onClick={() => setDrop(false)}>Undo</button></p>}
      {file && <p className="mb-2 flex items-center gap-1.5 text-sm text-emerald-700"><Upload className="h-4 w-4" />{file.name} ({Math.round(file.size / 1024)} KB)</p>}
      <input type="file" accept=".pdf,image/png,image/jpeg,image/webp" onChange={onPick} className="block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-royal/10 file:px-3 file:py-2 file:text-sm file:font-semibold file:text-royal" />
    </div>
  );

  return (
    <div className="pop-in fixed inset-0 z-50 overflow-y-auto bg-navy-900/60 p-3 sm:p-6" onClick={onClose} role="dialog" aria-modal="true" aria-label={edit ? 'Edit Examination' : 'Add New Examination'}>
      <form onSubmit={submit} onClick={(e) => e.stopPropagation()} className="card mx-auto my-4 w-full max-w-3xl !p-0">
        <div className="sticky top-0 z-10 flex items-center justify-between rounded-t-2xl border-b border-mint-200 bg-surface px-5 py-4">
          <div><h2 className="text-lg font-bold text-navy">{edit ? 'Edit Examination' : 'Add New Examination'}</h2><p className="text-xs text-slate-500">{cls ? `${classLabel(cls)} ka record – doosri class se alag` : 'Pehle class chunein'}</p></div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-lg p-1.5 hover:bg-lilac"><X /></button>
        </div>
        <div className="grid gap-4 p-5 sm:grid-cols-2">
          <div className="sm:col-span-2">{L('Examination Name', true)}<input className="input" value={f.name} onChange={(e) => set('name', e.target.value)} placeholder="Jaise: Mid-Term 2026 / Maths Monthly Test – November" required maxLength={120} /></div>
          <div>{L('Examination Type', true)}<select className="input" value={f.exam_type} onChange={(e) => set('exam_type', e.target.value)} required><option value="">Select type…</option>{types.map((t) => <option key={t}>{t}</option>)}</select></div>
          <div>{L('Academic Year')}<select className="input" value={f.academic_year} onChange={(e) => set('academic_year', e.target.value)}>{years.map((y) => <option key={y}>{y}</option>)}</select></div>
          <div>{L('Class', true)}<select className="input" value={f.class_id} onChange={(e) => set('class_id', e.target.value)} required disabled={edit || lockClass}><option value="">Select class…</option>{classes.map((c) => <option key={c.id} value={c.id}>{classLabel(c)}</option>)}</select>{edit && <p className="mt-1 text-[11px] text-slate-500">Class badli nahi ja sakti (records alag rakhne ke liye). Zarurat ho to naya exam banayein.</p>}</div>
          <div>{L('Section')}<input className="input bg-mint/50" value={cls ? cls.section || 'No section (open class)' : '—'} readOnly tabIndex={-1} /><p className="mt-1 text-[11px] text-slate-500">Section class ke saath juda hota hai (Classes page par banayein).</p></div>
          <div className="sm:col-span-2">{L('Subject')}<select className="input" value={f.subject_id} onChange={(e) => set('subject_id', e.target.value)} disabled={!f.class_id}><option value="">All subjects (poora exam / date sheet se)</option>{subs.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select><p className="mt-1 text-[11px] text-slate-500">Ek subject ka test ho to subject chunein; poore term ke exam ke liye khali chhorein aur Date Sheet mein subject-wise dates dein.</p></div>
          <div>{L('Examination Date')}<input type="date" className="input" value={f.start_date} onChange={(e) => set('start_date', e.target.value)} /></div>
          <div>{L('End Date (agar kai din ka exam ho)')}<input type="date" className="input" value={f.end_date} min={f.start_date || undefined} onChange={(e) => set('end_date', e.target.value)} /></div>
          <div>{L('Starting Time')}<input type="time" className="input" value={f.start_time} onChange={(e) => set('start_time', e.target.value)} /></div>
          <div>{L('Ending Time')}<input type="time" className="input" value={f.end_time} onChange={(e) => set('end_time', e.target.value)} /></div>
          <div>{L('Total Marks', true)}<input type="number" min={1} step="any" className="input" value={f.total_marks} onChange={(e) => set('total_marks', e.target.value)} required /></div>
          <div>{L('Passing Marks')}<input type="number" min={0} step="any" className="input" value={f.passing_marks} onChange={(e) => set('passing_marks', e.target.value)} placeholder="Khali = 33%" /></div>
          <div>{L('Duration (minutes)')}<input type="number" min={1} className="input" value={f.duration_minutes} onChange={(e) => { setDurAuto(false); set('duration_minutes', e.target.value); }} placeholder="Time se khud nikalta hai" /></div>
          <div>{L('Examination Room')}<input className="input" value={f.room} onChange={(e) => set('room', e.target.value)} maxLength={60} /></div>
          <div className="sm:col-span-2">{L('Teacher / Examiner Name')}<input className="input" list="exam-teachers" value={f.examiner_name} onChange={(e) => set('examiner_name', e.target.value)} maxLength={100} /><datalist id="exam-teachers">{teachers.map((t) => <option key={t} value={t} />)}</datalist></div>
          <div className="sm:col-span-2">{L('Syllabus / Chapters')}<textarea className="input" rows={2} value={f.syllabus} onChange={(e) => set('syllabus', e.target.value)} placeholder="Jaise: Chapter 1–4, Exercise 3.1" /></div>
          <div className="sm:col-span-2">{L('Instructions')}<textarea className="input" rows={2} value={f.instructions} onChange={(e) => set('instructions', e.target.value)} /></div>
          <FileRow label="Upload Question Paper" current={exam?.question_paper_path} file={paper} drop={dropPaper} setDrop={setDropPaper} onPick={pick(setPaper)} />
          <FileRow label="Upload Date Sheet" current={exam?.date_sheet_path} file={sheet} drop={dropSheet} setDrop={setDropSheet} onPick={pick(setSheet)} />
          <div className="sm:col-span-2">{L('Additional Notes')}<textarea className="input" rows={2} value={f.notes} onChange={(e) => set('notes', e.target.value)} /></div>
          <label className="flex items-start gap-3 rounded-xl bg-lilac/60 p-3 text-sm sm:col-span-2"><input type="checkbox" className="mt-0.5 h-5 w-5" checked={f.is_published} onChange={(e) => set('is_published', e.target.checked)} /><span><b className="text-navy">Students aur parents ko dikhayein</b><br /><span className="text-xs text-slate-500">Band ho to sirf admin aur is class ke teachers ko nazar aata hai. Question paper kabhi students ko nahi dikhta.</span></span></label>
        </div>
        {err && <p className="mx-5 mb-3 rounded-lg bg-red-50 p-3 text-sm text-red-600" role="alert">{err}</p>}
        <div className="flex justify-end gap-2 border-t border-mint-200 px-5 py-4"><button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button><button className="btn btn-primary" disabled={busy}>{busy ? <><Loader2 className="h-4 w-4 animate-spin" /> Saving…</> : edit ? 'Save changes' : 'Add Examination'}</button></div>
      </form>
    </div>
  );
}
