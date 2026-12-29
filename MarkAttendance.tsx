'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { AlertTriangle, CalendarOff, CheckCircle2, ChevronLeft, ChevronRight, Clock, Lock, Pencil, Printer, Search, Send } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useApp } from '@/components/AppContext';
import { ADMIN } from '@/lib/modules';
import { STATUSES, ST, Status, addDays, fmtLong, fmtTime, pct, printReport, rpc, sortStudents, todayPK, useTodayDate } from '@/lib/attendance';
import { LiveClock, Modal, Msg, Stat, StatusLists } from '@/components/attendance/ui';

type Row = { student_id: string; full_name: string; student_code: string; roll_no?: string; remarks?: string | null; status?: Status };

export default function MarkAttendance({ classId, cname, initialDate }: { classId: string; cname: string; initialDate?: string }) {
  const { profile, school } = useApp(); const isAdmin = ADMIN.includes(profile.role); const canMark = isAdmin || profile.role === 'teacher';
  const today = useTodayDate();
  const [picked, setPicked] = useState<string | null>(initialDate && initialDate < todayPK() ? initialDate : null);
  const date = isAdmin && picked && picked < today ? picked : today;
  const [loading, setLoading] = useState(true); const [err, setErr] = useState(''); const [msg, setMsg] = useState('');
  const [active, setActive] = useState<Row[]>([]); const [detail, setDetail] = useState<any>(null); const [cal, setCal] = useState<any>(null); const [by, setBy] = useState('');
  const [marks, setMarks] = useState<Record<string, Status>>({}); const [rem, setRem] = useState<Record<string, string>>({});
  const [edit, setEdit] = useState(false); const [reason, setReason] = useState('');
  const [filter, setFilter] = useState('all'); const [q, setQ] = useState('');
  const [warn, setWarn] = useState(false); const [review, setReview] = useState(false); const [busy, setBusy] = useState(false); const [justDone, setJustDone] = useState(false);
  const draftKey = `ss_att_draft:${school?.id}:${classId}:${date}`; const loaded = useRef('');

  const load = useCallback(async () => {
    setLoading(true); setErr(''); setMsg('');
    try {
      const [s, d, c] = await Promise.all([
        supabase.from('students').select('id,full_name,student_code,roll_no').eq('class_id', classId).eq('status', 'active').limit(1000),
        rpc('attendance_day_detail', { p_class: classId, p_date: date }),
        rpc('attendance_calendar', { p_from: date, p_to: date }),
      ]);
      if (s.error) throw s.error;
      setActive(sortStudents((s.data || []).map((x: any) => ({ student_id: x.id, full_name: x.full_name, student_code: x.student_code, roll_no: x.roll_no }))));
      setDetail(d); setCal((c || [])[0] || null); setEdit(false); setReason(''); setJustDone(false); setFilter('all'); setQ('');
      if (d?.session?.submitted_by) supabase.from('profiles').select('full_name').eq('id', d.session.submitted_by).maybeSingle().then(({ data }) => setBy(data?.full_name || ''));
      // draft wapas lein (sirf agar abhi submit nahi hui)
      let m: Record<string, Status> = {}, r: Record<string, string> = {};
      if (!d?.session) { try { const raw = localStorage.getItem(draftKey); if (raw) { const j = JSON.parse(raw); m = j.marks || {}; r = j.rem || {}; } } catch {} }
      setMarks(m); setRem(r); loaded.current = draftKey;
    } catch (e: any) { setErr(e.message || String(e)); }
    setLoading(false);
  }, [classId, date, draftKey]);
  useEffect(() => { load(); }, [load]);

  // draft auto-save (internet jaye ya page refresh ho to mehnat zaya na ho)
  useEffect(() => {
    if (loaded.current !== draftKey || detail?.session || loading) return;
    const t = setTimeout(() => { try { if (Object.keys(marks).length || Object.keys(rem).length) localStorage.setItem(draftKey, JSON.stringify({ marks, rem })); else localStorage.removeItem(draftKey); } catch {} }, 300);
    return () => clearTimeout(t);
  }, [marks, rem, draftKey, detail, loading]);

  const submitted = !!detail?.session; const rows: Row[] = detail?.rows || [];
  const schoolDay = cal ? cal.school_day : true;
  const canEdit = submitted && canMark && (isAdmin || date === today);
  // roster: mark mode = active students; edit mode = submitted rows + naye active students
  const roster: Row[] = useMemo(() => {
    if (!submitted) return active;
    const ids = new Set(rows.map((r) => r.student_id));
    return sortStudents([...rows, ...active.filter((a) => !ids.has(a.student_id))]);
  }, [submitted, rows, active]);
  const startEdit = () => { const m: Record<string, Status> = {}, r: Record<string, string> = {}; rows.forEach((x) => { m[x.student_id] = x.status as Status; if (x.remarks) r[x.student_id] = x.remarks; }); setMarks(m); setRem(r); setEdit(true); setMsg(''); };

  const counts = useMemo(() => { const c: Record<string, number> = { present: 0, absent: 0, late: 0, leave: 0 }; roster.forEach((s) => { const k = marks[s.student_id]; if (k) c[k]++; }); return c; }, [roster, marks]);
  const unmarked = roster.filter((s) => !marks[s.student_id]);
  const marked = roster.length - unmarked.length;
  const shown = roster.filter((s) => (filter === 'all' || (filter === 'unmarked' ? !marks[s.student_id] : marks[s.student_id] === filter)) && (!q || `${s.full_name} ${s.roll_no} ${s.student_code}`.toLowerCase().includes(q.toLowerCase())));
  const setAll = (st: Status) => { const m: Record<string, Status> = {}; roster.forEach((s) => (m[s.student_id] = st)); setMarks(m); };

  async function doSubmit() {
    setBusy(true); setMsg('');
    try {
      const p_rows = roster.map((s) => ({ student_id: s.student_id, status: marks[s.student_id], remarks: rem[s.student_id] || '' }));
      const res = await rpc('submit_attendance', { p_class: classId, p_date: date, p_rows });
      try { localStorage.removeItem(draftKey); } catch {}
      setDetail(res); setReview(false); setWarn(false); setJustDone(true);
      supabase.from('profiles').select('full_name').eq('id', res?.session?.submitted_by).maybeSingle().then(({ data }) => setBy(data?.full_name || ''));
    } catch (e: any) { setReview(false); setMsg(e.message); if (String(e.message).includes('pehle submit')) load(); }
    setBusy(false);
  }
  async function doCorrect() {
    if (reason.trim().length < 3) return setMsg('Correction ki wajah likhna zaroori hai.');
    const prev: Record<string, Row> = {}; rows.forEach((r) => (prev[r.student_id] = r));
    const p_changes = roster.filter((s) => marks[s.student_id] && (!prev[s.student_id] || prev[s.student_id].status !== marks[s.student_id] || (prev[s.student_id].remarks || '') !== (rem[s.student_id] || '')))
      .map((s) => ({ student_id: s.student_id, status: marks[s.student_id], remarks: rem[s.student_id] || '' }));
    if (!p_changes.length) return setMsg('Koi tabdeeli nahi ki gayi.');
    setBusy(true);
    try { const res = await rpc('correct_attendance', { p_class: classId, p_date: date, p_changes, p_reason: reason }); setDetail(res); setEdit(false); setMsg(`${p_changes.length} record theek kar diye gaye aur correction history mein likh diye gaye.`); }
    catch (e: any) { setMsg(e.message); }
    setBusy(false);
  }
  const onSubmitClick = () => { setMsg(''); if (!roster.length) return; if (unmarked.length) setWarn(true); else setReview(true); };
  const markRestPresent = () => { const m = { ...marks }; unmarked.forEach((s) => (m[s.student_id] = 'present')); setMarks(m); setWarn(false); setReview(true); };

  const sess = detail?.session;
  const printDaily = () => printReport({
    school: school?.name || '', title: `Daily Attendance Report – ${cname}`, meta: [['Class', cname], ['Date', fmtLong(date)], ['Submitted', sess ? fmtTime(sess.submitted_at) : '—']],
    summary: [['Total', sess?.n_total ?? 0], ['Present', sess?.n_present ?? 0, 'P'], ['Absent', sess?.n_absent ?? 0, 'A'], ['Late', sess?.n_late ?? 0, 'L'], ['Leave', sess?.n_leave ?? 0, 'V']],
    headers: ['#', 'Student Name', 'Student ID', 'Roll No', 'Status', 'Remarks'], rows: rows.map((r, i) => [i + 1, r.full_name, r.student_code, r.roll_no || '', ST[r.status as string]?.label, r.remarks || '']),
  });

  // ------------------------------- UI -------------------------------
  const header = (
    <div className="card flex flex-wrap items-center justify-between gap-3 !p-4">
      <div>
        <div className="text-xs font-bold uppercase tracking-widest text-royal">{cname} · Digital Register</div>
        <div className="text-xl font-extrabold text-navy sm:text-2xl">{fmtLong(date)}</div>
        <div className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500"><Clock className="h-3.5 w-3.5" /><LiveClock /> · Asia/Karachi{date !== today && <span className="rounded bg-amber-100 px-1.5 py-0.5 font-semibold text-amber-700">Purani date</span>}</div>
      </div>
      {isAdmin && (
        <div className="no-print flex items-center gap-1.5">
          <button className="btn btn-ghost !min-h-[40px] !px-3" aria-label="Pichla din" onClick={() => setPicked(addDays(date, -1))}><ChevronLeft className="h-4 w-4" /></button>
          <input type="date" className="input !w-auto" value={date} max={todayPK()} onChange={(e) => setPicked(e.target.value && e.target.value < today ? e.target.value : null)} />
          <button className="btn btn-ghost !min-h-[40px] !px-3" aria-label="Agla din" disabled={date >= today} onClick={() => setPicked(addDays(date, 1) >= today ? null : addDays(date, 1))}><ChevronRight className="h-4 w-4" /></button>
          {date !== today && <button className="btn btn-ghost !min-h-[40px]" onClick={() => setPicked(null)}>Aaj</button>}
        </div>)}
      {!isAdmin && <div className="flex items-center gap-1.5 rounded-xl bg-mint px-3 py-2 text-xs font-semibold text-royal"><Lock className="h-3.5 w-3.5" />Teacher sirf aaj ki attendance laga sakta hai</div>}
    </div>
  );

  if (loading) return <div className="space-y-3">{header}<div className="grid h-40 place-items-center"><div className="spinner" /></div></div>;
  if (err) return <div className="space-y-3">{header}<Msg kind="err">{err}</Msg></div>;

  // ---- already submitted: result view ----
  if (submitted && !edit) {
    const p = pct(sess.n_present, sess.n_late, sess.n_total);
    return (
      <div className="space-y-4">
        {header}
        <motion.div initial={{ scale: 0.97, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#0F1B3F] to-[#1D4ED8] p-5 text-white shadow-glow">
          <div className="flex flex-wrap items-center gap-3">
            <CheckCircle2 className="h-10 w-10 text-emerald-300" />
            <div className="min-w-0 flex-1"><div className="text-lg font-extrabold">{justDone ? 'Attendance successfully submit ho gayi!' : 'Attendance submitted'}</div>
              <div className="text-sm text-white/85">{cname} · {fmtLong(date)} · {fmtTime(sess.submitted_at)}{by ? ` · ${by}` : ''}{sess.correction_count > 0 ? ` · ${sess.correction_count} correction(s)` : ''}</div></div>
            <div className="text-right"><div className="text-3xl font-extrabold">{p ?? 0}%</div><div className="text-xs text-white/75">Attendance</div></div>
          </div>
        </motion.div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          <Stat label="Total Students" value={sess.n_total} tone="brand" /><Stat label="Present" value={sess.n_present} tone="present" /><Stat label="Absent" value={sess.n_absent} tone="absent" />
          <Stat label="Late" value={sess.n_late} tone="late" /><Stat label="Leave" value={sess.n_leave} tone="leave" />
        </div>
        {msg && <Msg kind={msg.includes('theek kar') ? 'ok' : 'err'}>{msg}</Msg>}
        <div className="no-print flex flex-wrap gap-2">
          {canEdit && <button className="btn btn-ghost" onClick={startEdit}><Pencil className="h-4 w-4" />Edit Attendance</button>}
          {!canEdit && canMark && <span className="flex items-center gap-1.5 rounded-xl bg-slate-100 px-3 text-xs text-slate-500"><Lock className="h-3.5 w-3.5" />Is date ki correction sirf Principal kar sakta hai</span>}
          <button className="btn btn-ghost" onClick={printDaily}><Printer className="h-4 w-4" />Daily Report (Print / PDF)</button>
        </div>
        <div className="card"><StatusLists rows={rows} date={date} className={cname} initial={sess.n_absent ? 'absent' : 'present'} /></div>
      </div>
    );
  }

  if (!canMark) return <div className="space-y-3">{header}<Msg>Is date ki attendance abhi submit nahi hui.</Msg></div>;
  if (!schoolDay && !submitted) return <div className="space-y-3">{header}<div className="card flex items-center gap-3 text-slate-600"><CalendarOff className="h-8 w-8 text-slate-400" /><div><b className="text-navy">{cal?.holiday || 'Weekend'}</b><div className="text-sm">Is din school band hai, attendance nahi lagti. {isAdmin ? 'Agar school khula tha to Calendar tab mein isay “Working day” set karein.' : 'Principal se rabta karein agar school khula hai.'}</div></div></div></div>;
  if (!roster.length) return <div className="space-y-3">{header}<Msg kind="warn">Is class mein koi active student nahi. Pehle “Students” tab se student add karein.</Msg></div>;

  // ---- marking register ----
  return (
    <div className="space-y-3">
      {header}
      {edit && <Msg kind="warn"><b>Edit mode:</b> sirf tabdeel hone wale records save honge. Har tabdeeli wajah ke saath correction history mein likhi jayegi.</Msg>}
      {msg && <Msg kind="err">{msg}</Msg>}
      <div className="card !p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[180px] flex-1"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input className="input !pl-9" placeholder="Naam / roll / ID search…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
          <button className="btn btn-ghost" onClick={() => setAll('present')}>Sab Present</button>
          <button className="btn btn-ghost" onClick={() => { setMarks({}); setRem({}); }}>Clear</button>
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-6">
          <Stat label="Total" value={roster.length} tone="brand" onClick={() => setFilter('all')} active={filter === 'all'} />
          {STATUSES.map((s) => <Stat key={s.key} label={s.label} value={counts[s.key]} tone={s.key} onClick={() => setFilter(filter === s.key ? 'all' : s.key)} active={filter === s.key} />)}
          <Stat label="Unmarked" value={unmarked.length} onClick={() => setFilter(filter === 'unmarked' ? 'all' : 'unmarked')} active={filter === 'unmarked'} />
        </div>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100" aria-label={`${marked} of ${roster.length} marked`}><div className="h-full rounded-full bg-gradient-to-r from-royal to-soft transition-all" style={{ width: `${(marked / roster.length) * 100}%` }} /></div>
      </div>

      <div className="card overflow-hidden !p-0">
        <div className="hidden grid-cols-[44px_minmax(160px,1.4fr)_110px_70px_minmax(260px,1.2fr)_minmax(140px,1fr)] gap-2 bg-lilac px-4 py-3 text-xs font-semibold text-navy/70 md:grid">
          <div>#</div><div>Student Name</div><div>Student ID</div><div>Roll</div><div>Attendance Status</div><div>Remarks (optional)</div>
        </div>
        <div className="divide-y divide-mint-100">
          {shown.length === 0 && <p className="p-8 text-center text-sm text-slate-500">Is filter mein koi student nahi.</p>}
          {shown.map((s) => {
            const i = roster.findIndex((x) => x.student_id === s.student_id); const cur = marks[s.student_id];
            return (
              <div key={s.student_id} className={`grid grid-cols-[32px_1fr] items-center gap-x-2 gap-y-2 px-4 py-3 transition md:grid-cols-[44px_minmax(160px,1.4fr)_110px_70px_minmax(260px,1.2fr)_minmax(140px,1fr)] ${cur ? ST[cur].soft : ''}`}>
                <div className="text-sm text-slate-400">{i + 1}</div>
                <div className="min-w-0"><div className="truncate font-semibold text-navy">{s.full_name}</div><div className="text-xs text-slate-500 md:hidden">Roll {s.roll_no || '—'} · {s.student_code}</div></div>
                <div className="hidden text-xs text-slate-600 md:block">{s.student_code}</div><div className="hidden text-sm md:block">{s.roll_no || '—'}</div>
                <div className="col-span-2 flex gap-1.5 md:col-span-1" role="radiogroup" aria-label={`${s.full_name} attendance`}>
                  {STATUSES.map((x) => (
                    <button key={x.key} role="radio" aria-checked={cur === x.key} onClick={() => setMarks({ ...marks, [s.student_id]: x.key })}
                      className={`h-11 min-w-[44px] flex-1 rounded-xl text-xs font-bold transition active:scale-95 ${cur === x.key ? `${x.solid} text-white shadow-md` : 'bg-white text-slate-500 ring-1 ring-slate-200 hover:bg-slate-50'}`}>
                      <span className="sm:hidden">{x.short}</span><span className="hidden sm:inline">{x.label}</span></button>))}
                </div>
                <input className="input col-span-2 !py-2 md:col-span-1" placeholder="Remarks" maxLength={300} value={rem[s.student_id] || ''} onChange={(e) => setRem({ ...rem, [s.student_id]: e.target.value })} aria-label={`${s.full_name} remarks`} />
              </div>);
          })}
        </div>
      </div>

      {edit && <div className="card"><label className="label" htmlFor="why">Correction ki wajah (zaroori)</label><input id="why" className="input" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Jaise: galti se absent lag gaya tha, parent ka message aaya" /></div>}

      <div className="no-print sticky bottom-2 z-20 flex flex-wrap items-center gap-3 rounded-2xl border border-mint-200 bg-white/95 p-3 shadow-2xl backdrop-blur">
        <div className="text-sm"><b className="text-navy">{marked}/{roster.length}</b> marked · <span className="text-emerald-700">{counts.present}P</span> · <span className="text-red-600">{counts.absent}A</span> · <span className="text-amber-600">{counts.late}L</span> · <span className="text-sky-600">{counts.leave}Lv</span></div>
        <div className="ml-auto flex gap-2">
          {edit && <button className="btn btn-ghost" onClick={() => { setEdit(false); setMsg(''); }}>Cancel</button>}
          {edit ? <button className="btn btn-primary" disabled={busy} onClick={doCorrect}><Pencil className="h-4 w-4" />{busy ? 'Saving…' : 'Save correction'}</button>
            : <button className="btn btn-primary !px-6 !text-base" disabled={busy} onClick={onSubmitClick}><Send className="h-4 w-4" />SUBMIT ATTENDANCE</button>}
        </div>
      </div>

      <Modal open={warn} onClose={() => setWarn(false)} title="Kuch students ki attendance mark nahi hui">
        <div className="space-y-3">
          <div className="flex gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-800"><AlertTriangle className="h-5 w-5 shrink-0" /><span><b>{unmarked.length}</b> student(s) abhi unmarked hain. Register mukammal hona zaroori hai.</span></div>
          <ul className="max-h-48 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-100 text-sm">{unmarked.map((s) => <li key={s.student_id} className="px-3 py-2">{s.roll_no || '—'} · {s.full_name}</li>)}</ul>
          <div className="flex flex-wrap justify-end gap-2"><button className="btn btn-ghost" onClick={() => { setWarn(false); setFilter('unmarked'); }}>Wapas jayein (unmarked dekhein)</button><button className="btn btn-primary" onClick={markRestPresent}>Baqi sab Present mark karein</button></div>
        </div>
      </Modal>
      <Modal open={review} onClose={() => !busy && setReview(false)} title="Attendance submit karein?">
        <div className="space-y-3">
          <p className="text-sm text-slate-600"><b>{cname}</b> · {fmtLong(date)}</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{STATUSES.map((s) => <Stat key={s.key} label={s.label} value={counts[s.key]} tone={s.key} />)}</div>
          {counts.absent > 0 && <div className="rounded-xl bg-red-50 p-3 text-sm text-red-800"><b>Absent ({counts.absent}):</b> {roster.filter((s) => marks[s.student_id] === 'absent').map((s) => s.full_name).join(', ')}</div>}
          <p className="text-xs text-slate-500">Submit ke baad is date ki attendance dobara submit nahi ho sakti; tabdeeli sirf “Edit Attendance” (wajah ke saath) se hogi.</p>
          <div className="flex justify-end gap-2"><button className="btn btn-ghost" disabled={busy} onClick={() => setReview(false)}>Wapas</button><button className="btn btn-primary" disabled={busy} onClick={doSubmit}>{busy ? 'Submitting…' : 'Confirm & Submit'}</button></div>
        </div>
      </Modal>
    </div>
  );
}
