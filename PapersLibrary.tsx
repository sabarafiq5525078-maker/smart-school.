'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Archive, ArchiveRestore, Download, Eye, FileImage, FileText, Loader2, Pencil, Plus, RefreshCw, Search, Trash2, X } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useApp } from '@/components/AppContext';
import { EXAM_TYPES, classLabel, currentAcademicYear, errText, examFilePath, fmtDate, openExamFile, removeExamFile, validateFile, yearOptions } from '@/lib/exams';
import { useExamRefs } from './useExamRefs';

type Form = { id?: string; title: string; class_id: string; subject_id: string; exam_type: string; academic_year: string; exam_id: string; file?: File | null; old?: any };
const kb = (n?: number | null) => (n ? (n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB') : '—');

export default function PapersLibrary({ classId }: { classId?: string }) {
  const { school, profile } = useApp(); const { classes, subjects, ready, isAdmin, subjectsFor } = useExamRefs();
  const [rows, setRows] = useState<any[]>([]); const [exams, setExams] = useState<any[]>([]); const [loading, setLoading] = useState(true); const [err, setErr] = useState(''); const [msg, setMsg] = useState('');
  const [tab, setTab] = useState<'current' | 'archive'>('current'); const [q, setQ] = useState(''); const [cls, setCls] = useState(classId || ''); const [sub, setSub] = useState(''); const [type, setType] = useState(''); const [year, setYear] = useState('');
  const [form, setForm] = useState<Form | null>(null); const [saving, setSaving] = useState(false); const [del, setDel] = useState<any | null>(null); const [replaceFor, setReplaceFor] = useState<any | null>(null);
  const replRef = useRef<HTMLInputElement>(null);
  const canWrite = isAdmin || profile?.role === 'teacher';

  const load = useCallback(async () => {
    setLoading(true);
    let qy = supabase.from('question_papers').select('*').order('created_at', { ascending: false }).limit(3000); if (classId) qy = qy.eq('class_id', classId);
    const [{ data, error }, ex] = await Promise.all([qy, supabase.from('exams').select('id,name,class_id,subject_id,exam_type,academic_year').order('created_at', { ascending: false }).limit(1000)]);
    if (error) setErr(error.message); else setRows(data || []); setExams(ex.data || []); setLoading(false);
  }, [classId]);
  useEffect(() => { load(); }, [load]);

  const cMap = useMemo(() => Object.fromEntries(classes.map((c) => [c.id, c])), [classes]);
  const sMap = useMemo(() => Object.fromEntries(subjects.map((s) => [s.id, s.name])), [subjects]);
  const years = useMemo(() => yearOptions(rows.map((r) => r.academic_year)).filter((y) => rows.some((r) => r.academic_year === y)), [rows]);
  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return rows.filter((r) => (tab === 'archive') === !!r.is_archived && (!cls || r.class_id === cls) && (!sub || r.subject_id === sub) && (!type || r.exam_type === type) && (!year || r.academic_year === year)
      && (!s || [r.title, r.file_name, r.exam_type, r.academic_year, classLabel(cMap[r.class_id]), sMap[r.subject_id]].join(' ').toLowerCase().includes(s)));
  }, [rows, tab, cls, sub, type, year, q, cMap, sMap]);
  const nArchive = rows.filter((r) => r.is_archived).length;

  async function save(e: React.FormEvent) {
    e.preventDefault(); if (!form) return; setErr('');
    if (!form.title.trim() || !form.class_id) return setErr('Title aur class zaroori hain.');
    if (!form.id && !form.file) return setErr('Question paper ki file chunein.');
    setSaving(true); let newPath = '';
    try {
      const base: any = { title: form.title.trim(), class_id: form.class_id, subject_id: form.subject_id || null, exam_type: form.exam_type || null, academic_year: form.academic_year || null, exam_id: form.exam_id || null };
      if (form.file) {
        const bad = validateFile(form.file); if (bad) throw new Error(bad);
        newPath = examFilePath(school.id, form.class_id, 'papers', form.file.name);
        const up = await supabase.storage.from('school-files').upload(newPath, form.file, { contentType: form.file.type }); if (up.error) throw up.error;
        Object.assign(base, { file_path: newPath, file_name: form.file.name, mime_type: form.file.type, file_size: form.file.size });
      }
      const r = form.id ? await supabase.from('question_papers').update(base).eq('id', form.id) : await supabase.from('question_papers').insert({ ...base, source: 'library' });
      if (r.error) throw r.error;
      if (form.id && newPath && form.old?.file_path) await removeExamFile(form.old.file_path);
      setForm(null); setMsg(form.id ? 'Question paper update ho gaya.' : 'Question paper upload ho gaya.'); load();
    } catch (x: any) { if (newPath) await removeExamFile(newPath); setErr(errText(x.message || String(x))); }
    setSaving(false);
  }

  async function replaceFile(r: any, file: File) {
    setErr(''); setMsg(''); const bad = validateFile(file); if (bad) return setErr(bad);
    const path = examFilePath(school.id, r.class_id, 'papers', file.name);
    const up = await supabase.storage.from('school-files').upload(path, file, { contentType: file.type }); if (up.error) return setErr(errText(up.error.message));
    const { error } = await supabase.from('question_papers').update({ file_path: path, file_name: file.name, mime_type: file.type, file_size: file.size }).eq('id', r.id);
    if (error) { await removeExamFile(path); return setErr(errText(error.message)); }
    if (isAdmin && r.exam_id) await supabase.from('exams').update({ question_paper_path: path }).eq('id', r.exam_id).eq('question_paper_path', r.file_path);
    await removeExamFile(r.file_path); setMsg('File replace ho gayi.'); load();
  }
  async function archive(r: any, on: boolean) { const { error } = await supabase.from('question_papers').update({ is_archived: on }).eq('id', r.id); if (error) setErr(errText(error.message)); else load(); }
  async function archiveOld() {
    const cur = currentAcademicYear(); const old = rows.filter((r) => !r.is_archived && r.academic_year && r.academic_year < cur);
    if (!old.length) return setMsg('Purane saal ka koi paper nahi jo archive karna ho.');
    if (!window.confirm(`${old.length} purane saal ke papers archive mein chale jayenge. Jari rakhein?`)) return;
    const { error } = await supabase.from('question_papers').update({ is_archived: true }).in('id', old.map((r) => r.id)); if (error) setErr(errText(error.message)); else { setMsg(`${old.length} papers archive ho gaye.`); load(); }
  }
  async function remove() {
    const r = del; if (!r) return; const { error } = await supabase.from('question_papers').delete().eq('id', r.id); if (error) { setErr(errText(error.message)); return setDel(null); }
    if (r.exam_id) await supabase.from('exams').update({ question_paper_path: null }).eq('id', r.exam_id).eq('question_paper_path', r.file_path);
    await removeExamFile(r.file_path); setDel(null); setMsg('Question paper delete ho gaya.'); load();
  }
  const view = (r: any, dl: boolean) => openExamFile(r.file_path, dl ? (r.file_name || r.title) : undefined);
  const open = (r?: any) => setForm(r ? { id: r.id, title: r.title, class_id: r.class_id, subject_id: r.subject_id || '', exam_type: r.exam_type || '', academic_year: r.academic_year || '', exam_id: r.exam_id || '', old: r } : { title: '', class_id: classId || cls || '', subject_id: '', exam_type: '', academic_year: currentAcademicYear(), exam_id: '', file: null });

  if (!ready) return <div className="grid place-items-center py-16"><div className="spinner" /></div>;
  return (
    <div className="space-y-4">
      <div className="no-print card !p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[200px] flex-1"><Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" /><input className="input !pl-9" placeholder="Search papers…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search question papers" /></div>
          {!classId && <select className="input !w-auto" value={cls} onChange={(e) => { setCls(e.target.value); setSub(''); }} aria-label="Class"><option value="">All classes</option>{classes.map((c) => <option key={c.id} value={c.id}>{classLabel(c)}</option>)}</select>}
          <select className="input !w-auto" value={sub} onChange={(e) => setSub(e.target.value)} aria-label="Subject"><option value="">All subjects</option>{(cls || classId ? subjectsFor(cls || classId) : subjects).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
          <select className="input !w-auto" value={type} onChange={(e) => setType(e.target.value)} aria-label="Examination type"><option value="">All types</option>{EXAM_TYPES.map((t) => <option key={t}>{t}</option>)}</select>
          <select className="input !w-auto" value={year} onChange={(e) => setYear(e.target.value)} aria-label="Academic year"><option value="">All years</option>{years.map((y) => <option key={y}>{y}</option>)}</select>
          {canWrite && <button className="btn btn-primary" onClick={() => open()}><Plus className="h-4 w-4" />Upload paper</button>}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          {([['current', 'Current papers'], ['archive', `Previous years archive (${nArchive})`]] as const).map(([k, l]) => <button key={k} onClick={() => setTab(k)} className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${tab === k ? 'bg-royal text-white' : 'bg-lilac text-slate-600 hover:bg-mint-100'}`}>{l}</button>)}
          {isAdmin && tab === 'current' && <button className="ml-auto inline-flex items-center gap-1.5 rounded-lg bg-lilac px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-mint-100" onClick={archiveOld}><Archive className="h-3.5 w-3.5" />Purane saal archive karein</button>}
        </div>
      </div>
      {msg && <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800" role="status">{msg}</p>}
      {err && !form && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-600" role="alert">{err}</p>}
      <input ref={replRef} type="file" hidden accept=".pdf,image/png,image/jpeg,image/webp" onChange={(e) => { const f = e.target.files?.[0]; if (f && replaceFor) replaceFile(replaceFor, f); e.target.value = ''; }} />

      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="card overflow-hidden !p-0">
        <div className="overflow-x-auto"><table className="w-full">
          <thead><tr><th className="th">Paper</th><th className="th">Class</th><th className="th">Subject</th><th className="th">Type</th><th className="th">Year</th><th className="th">Size</th><th className="th">Uploaded</th><th className="th no-print">Actions</th></tr></thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? <tr><td colSpan={8} className="py-12 text-center"><Loader2 className="mx-auto h-6 w-6 animate-spin text-royal" /></td></tr>
              : shown.length === 0 ? <tr><td colSpan={8} className="py-12 text-center text-sm text-slate-500">{rows.length === 0 ? 'Abhi koi question paper upload nahi hua.' : 'Is filter ke mutabiq koi paper nahi.'}</td></tr>
              : shown.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50">
                  <td className="td"><div className="flex items-center gap-2">{(r.mime_type || '').startsWith('image/') ? <FileImage className="h-4 w-4 shrink-0 text-royal" /> : <FileText className="h-4 w-4 shrink-0 text-royal" />}<span className="max-w-[240px] truncate font-semibold text-navy" title={r.file_name || ''}>{r.title}</span></div></td>
                  <td className="td">{classLabel(cMap[r.class_id])}</td><td className="td">{sMap[r.subject_id] || '—'}</td><td className="td">{r.exam_type || '—'}</td><td className="td">{r.academic_year || '—'}</td><td className="td">{kb(r.file_size)}</td><td className="td">{fmtDate(String(r.created_at).slice(0, 10))}</td>
                  <td className="td no-print"><div className="flex gap-1.5">
                    <button className="btn btn-ghost !min-h-0 !px-2 !py-1.5" title="View" aria-label="View" onClick={() => view(r, false)}><Eye className="h-3.5 w-3.5" /></button>
                    <button className="btn btn-ghost !min-h-0 !px-2 !py-1.5" title="Download" aria-label="Download" onClick={() => view(r, true)}><Download className="h-3.5 w-3.5" /></button>
                    {canWrite && <><button className="btn btn-ghost !min-h-0 !px-2 !py-1.5" title="Replace file" aria-label="Replace file" onClick={() => { setReplaceFor(r); setTimeout(() => replRef.current?.click(), 0); }}><RefreshCw className="h-3.5 w-3.5" /></button>
                      <button className="btn btn-ghost !min-h-0 !px-2 !py-1.5" title="Edit details" aria-label="Edit details" onClick={() => open(r)}><Pencil className="h-3.5 w-3.5" /></button>
                      <button className="btn btn-ghost !min-h-0 !px-2 !py-1.5" title={r.is_archived ? 'Restore' : 'Archive'} aria-label={r.is_archived ? 'Restore' : 'Archive'} onClick={() => archive(r, !r.is_archived)}>{r.is_archived ? <ArchiveRestore className="h-3.5 w-3.5" /> : <Archive className="h-3.5 w-3.5" />}</button></>}
                    {isAdmin && <button className="btn btn-danger !min-h-0 !px-2 !py-1.5" title="Delete" aria-label="Delete" onClick={() => setDel(r)}><Trash2 className="h-3.5 w-3.5" /></button>}
                  </div></td>
                </tr>))}
          </tbody></table></div>
        <div className="border-t border-slate-100 px-4 py-3 text-sm text-slate-500">{shown.length} papers</div>
      </motion.div>

      {form && (
        <div className="pop-in fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-navy-900/60 p-4" onClick={() => setForm(null)} role="dialog" aria-modal="true">
          <form onSubmit={save} onClick={(e) => e.stopPropagation()} className="card my-6 w-full max-w-xl">
            <div className="mb-4 flex items-center justify-between"><h2 className="text-lg font-bold text-navy">{form.id ? 'Edit question paper' : 'Upload question paper'}</h2><button type="button" onClick={() => setForm(null)} aria-label="Close"><X /></button></div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2"><label className="label">Title *</label><input className="input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required maxLength={150} placeholder="Jaise: Maths Mid-Term 2025" /></div>
              <div><label className="label">Class *</label><select className="input" value={form.class_id} disabled={!!form.id || !!classId} onChange={(e) => setForm({ ...form, class_id: e.target.value, subject_id: '', exam_id: '' })} required><option value="">Select…</option>{classes.map((c) => <option key={c.id} value={c.id}>{classLabel(c)}</option>)}</select></div>
              <div><label className="label">Subject</label><select className="input" value={form.subject_id} onChange={(e) => setForm({ ...form, subject_id: e.target.value })} disabled={!form.class_id}><option value="">—</option>{subjectsFor(form.class_id).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
              <div><label className="label">Examination type</label><select className="input" value={form.exam_type} onChange={(e) => setForm({ ...form, exam_type: e.target.value })}><option value="">—</option>{EXAM_TYPES.map((t) => <option key={t}>{t}</option>)}</select></div>
              <div><label className="label">Academic year</label><select className="input" value={form.academic_year} onChange={(e) => setForm({ ...form, academic_year: e.target.value })}>{yearOptions([form.academic_year]).map((y) => <option key={y}>{y}</option>)}</select></div>
              <div className="sm:col-span-2"><label className="label">Link to examination (optional)</label><select className="input" value={form.exam_id} onChange={(e) => setForm({ ...form, exam_id: e.target.value })} disabled={!form.class_id}><option value="">—</option>{exams.filter((x) => x.class_id === form.class_id).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></div>
              <div className="sm:col-span-2 rounded-xl border border-dashed border-mint-300 bg-mint/40 p-3"><label className="label">{form.id ? 'Nayi file (sirf replace karna ho to)' : 'File *'} <span className="font-normal text-slate-400">PDF / PNG / JPG, max 10MB</span></label>
                <input type="file" accept=".pdf,image/png,image/jpeg,image/webp" className="block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-royal/10 file:px-3 file:py-2 file:font-semibold file:text-royal" onChange={(e) => { const f = e.target.files?.[0] || null; const bad = f ? validateFile(f) : null; if (bad) { setErr(bad); e.target.value = ''; setForm({ ...form, file: null }); } else { setErr(''); setForm({ ...form, file: f }); } }} />
                {form.old && !form.file && <p className="mt-1 text-xs text-slate-500">Maujooda: {form.old.file_name || 'file'}</p>}</div>
            </div>
            {err && <p className="mt-3 rounded-lg bg-red-50 p-2 text-sm text-red-600" role="alert">{err}</p>}
            <div className="mt-5 flex justify-end gap-2"><button type="button" className="btn btn-ghost" onClick={() => setForm(null)}>Cancel</button><button className="btn btn-primary" disabled={saving}>{saving ? 'Saving…' : form.id ? 'Save' : 'Upload'}</button></div>
          </form>
        </div>)}
      {del && (
        <div className="pop-in fixed inset-0 z-50 grid place-items-center bg-navy-900/60 p-4" onClick={() => setDel(null)} role="alertdialog" aria-modal="true">
          <div className="card w-full max-w-sm" onClick={(e) => e.stopPropagation()}><h2 className="text-lg font-bold text-red-600">Delete question paper?</h2><p className="mt-2 text-sm text-slate-600"><b className="text-navy">{del.title}</b> aur uski file hamesha ke liye hat jayegi. Purane saal ka rakhna ho to Archive istemal karein.</p>
            <div className="mt-5 flex justify-end gap-2"><button className="btn btn-ghost" onClick={() => setDel(null)}>Cancel</button><button className="btn !bg-red-600 !text-white hover:!bg-red-700" onClick={remove}>Yes, delete</button></div></div>
        </div>)}
    </div>
  );
}
