'use client';
import { useCallback, useEffect, useState } from 'react';
import { Archive, LogOut, Pencil, RotateCcw, Search, Trash2, UserPlus } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useApp } from '@/components/AppContext';
import { ADMIN } from '@/lib/modules';
import { className, fmtDateTime, fmtShort, rpc, sortStudents, todayPK } from '@/lib/attendance';
import { ClassPicker, Modal, Msg, Tabs } from '@/components/attendance/ui';

const EMPTY = { full_name: '', father_name: '', roll_no: '', gender: '', dob: '', contact: '', parent_contact: '', address: '', admission_date: todayPK(), previous_school: '' };
const BADGE: Record<string, string> = { active: 'bg-emerald-100 text-emerald-700', left: 'bg-red-100 text-red-700', transferred: 'bg-sky-100 text-sky-700', archived: 'bg-slate-200 text-slate-600', pending: 'bg-amber-100 text-amber-700', approved: 'bg-emerald-100 text-emerald-700', rejected: 'bg-red-100 text-red-700' };

export default function Students({ classes, classId }: { classes: any[]; classId?: string }) {
  const { profile } = useApp(); const isAdmin = ADMIN.includes(profile.role); const canDelete = ['principal', 'school_owner'].includes(profile.role);
  const [tab, setTab] = useState('roster'); const [cid, setCid] = useState(classId || (classes.length === 1 ? classes[0].id : ''));
  const [status, setStatus] = useState('active'); const [q, setQ] = useState(''); const [list, setList] = useState<any[]>([]);
  const [reqs, setReqs] = useState<any[]>([]); const [msg, setMsg] = useState<{ k: 'ok' | 'err'; t: string } | null>(null);
  const [form, setForm] = useState<any>(EMPTY); const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<any>(null); const [leaving, setLeaving] = useState<{ s: any; to: string } | null>(null); const [reason, setReason] = useState(''); const [lDate, setLDate] = useState(todayPK());
  const [del, setDel] = useState<any>(null); const [confirm, setConfirm] = useState(''); const [rv, setRv] = useState<{ r: any; ok: boolean } | null>(null); const [note, setNote] = useState('');
  const ok = (t: string) => setMsg({ k: 'ok', t }); const bad = (e: any) => setMsg({ k: 'err', t: e.message || String(e) });
  useEffect(() => { if (classId) setCid(classId); }, [classId]);

  const loadList = useCallback(async () => {
    if (!cid) { setList([]); return; }
    let qy = supabase.from('students').select('id,full_name,student_code,roll_no,father_name,contact,parent_contact,address,status,left_date,leaving_reason,class_id').eq('class_id', cid).limit(1000);
    if (status !== 'all') qy = qy.eq('status', status);
    const { data, error } = await qy; if (error) bad(error); else setList(sortStudents(data || []));
  }, [cid, status]);
  const loadReqs = useCallback(async () => {
    let qy = supabase.from('student_requests').select('*').order('requested_at', { ascending: false }).limit(200); if (classId) qy = qy.eq('class_id', classId);
    const { data } = await qy; setReqs(data || []);
  }, [classId]);
  useEffect(() => { loadList(); }, [loadList]); useEffect(() => { loadReqs(); }, [loadReqs]);
  const pendingCount = reqs.filter((r) => r.status === 'pending').length;
  const cn = (id: string) => className(classes.find((c) => c.id === id)) || '—';
  const args = (c: string) => ({ p_class: c, p_full_name: form.full_name, p_father_name: form.father_name, p_roll_no: form.roll_no, p_gender: form.gender || null, p_dob: form.dob || null, p_contact: form.contact, p_parent_contact: form.parent_contact, p_address: form.address, p_admission_date: form.admission_date || null, p_previous_school: form.previous_school });

  async function submitNew(e: React.FormEvent) {
    e.preventDefault(); setMsg(null); if (!cid) return setMsg({ k: 'err', t: 'Class select karein.' }); setBusy(true);
    try {
      if (isAdmin) { const r = await rpc('add_student', args(cid)); ok(`Student add ho gaya. Student ID: ${r.student_code} · Roll No: ${r.roll_no}. Uska attendance register ${cn(cid)} se jud gaya hai.`); }
      else { await rpc('request_student', args(cid)); ok('Request Principal ko bhej di gayi. Approval ke baad student active list mein aa jayega.'); loadReqs(); }
      setForm(EMPTY); loadList();
    } catch (er) { bad(er); }
    setBusy(false);
  }
  async function saveEdit() {
    setBusy(true); setMsg(null);
    try { await rpc('update_student_details', { p_student: editing.id, p_father_name: editing.father_name, p_roll_no: editing.roll_no, p_contact: editing.contact, p_parent_contact: editing.parent_contact, p_address: editing.address }); setEditing(null); ok('Student ka record update ho gaya.'); loadList(); } catch (er) { bad(er); }
    setBusy(false);
  }
  async function changeStatus() {
    if (!leaving) return; setBusy(true); setMsg(null);
    try { await rpc('set_student_status', { p_student: leaving.s.id, p_status: leaving.to, p_reason: reason, p_date: lDate }); ok(leaving.to === 'active' ? 'Student dobara active ho gaya.' : 'Student active list se hata diya gaya. Uski purani attendance history mehfooz hai.'); setLeaving(null); setReason(''); loadList(); } catch (er) { bad(er); }
    setBusy(false);
  }
  async function doDelete() {
    setBusy(true); setMsg(null);
    try { const r = await rpc('delete_student_permanently', { p_student: del.id, p_confirm: confirm }); ok(`Student permanently delete ho gaya (${r.attendance_rows_removed} attendance records ke saath). Snapshot audit log mein mehfooz hai.`); setDel(null); setConfirm(''); loadList(); } catch (er) { bad(er); }
    setBusy(false);
  }
  async function review() {
    if (!rv) return; setBusy(true); setMsg(null);
    try { const r = await rpc('review_student_request', { p_id: rv.r.id, p_approve: rv.ok, p_note: note }); ok(rv.ok ? `Approve ho gaya. Student ID: ${r.student_code}, Roll No: ${r.roll_no}.` : 'Request reject kar di gayi.'); setRv(null); setNote(''); loadReqs(); loadList(); } catch (er) { bad(er); }
    setBusy(false);
  }
  const shown = list.filter((s) => !q || `${s.full_name} ${s.roll_no} ${s.student_code}`.toLowerCase().includes(q.toLowerCase()));
  const f = (k: string, label: string, type = 'text', req = false) => <div><label className="label">{label}{req && ' *'}</label><input className="input" type={type} required={req} value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} /></div>;

  return (
    <div className="space-y-3">
      <Tabs value={tab} onChange={(t) => { setTab(t); setMsg(null); }} tabs={[['roster', 'Class Students'], ['add', isAdmin ? 'Add Student' : 'Request New Student', <UserPlus key="a" className="h-4 w-4" />], ['requests', `Requests${pendingCount ? ` (${pendingCount})` : ''}`]]} />
      {msg && <Msg kind={msg.k}>{msg.t}</Msg>}
      {tab !== 'requests' && !classId && <ClassPicker classes={classes} value={cid} onChange={setCid} />}

      {tab === 'roster' && (!cid ? <Msg>Class select karein.</Msg> : (<>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[200px] flex-1"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input className="input !pl-9" placeholder="Search…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
          {isAdmin && <select className="input !w-auto" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status filter">{['active', 'left', 'transferred', 'archived', 'all'].map((s) => <option key={s} value={s}>{s === 'all' ? 'Sab' : s[0].toUpperCase() + s.slice(1)}</option>)}</select>}
        </div>
        <div className="card overflow-hidden !p-0"><div className="overflow-x-auto"><table className="w-full"><thead><tr>{['Roll', 'Student', 'Student ID', 'Father', 'Parent contact', 'Status', ''].map((h) => <th key={h} className="th">{h}</th>)}</tr></thead>
          <tbody className="divide-y divide-mint-100">{shown.length === 0 ? <tr><td className="td text-slate-500" colSpan={7}>Koi student nahi.</td></tr> : shown.map((s) => (
            <tr key={s.id}><td className="td">{s.roll_no || '—'}</td><td className="td font-medium">{s.full_name}</td><td className="td text-xs">{s.student_code}</td><td className="td">{s.father_name || '—'}</td><td className="td">{s.parent_contact || '—'}</td>
              <td className="td"><span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${BADGE[s.status]}`}>{s.status}</span>{s.left_date && <div className="text-[11px] text-slate-400">{fmtShort(s.left_date)}</div>}</td>
              <td className="td"><div className="flex gap-1">
                <button title="Edit details" aria-label="Edit details" className="grid h-8 w-8 place-items-center rounded-lg hover:bg-lilac" onClick={() => setEditing({ ...s })}><Pencil className="h-4 w-4" /></button>
                {isAdmin && s.status === 'active' && <><button title="Mark as Left School" aria-label="Mark as left school" className="grid h-8 w-8 place-items-center rounded-lg text-amber-600 hover:bg-amber-50" onClick={() => { setLeaving({ s, to: 'left' }); setReason(''); }}><LogOut className="h-4 w-4" /></button>
                  <button title="Archive" aria-label="Archive" className="grid h-8 w-8 place-items-center rounded-lg text-slate-600 hover:bg-slate-100" onClick={() => { setLeaving({ s, to: 'archived' }); setReason(''); }}><Archive className="h-4 w-4" /></button></>}
                {isAdmin && s.status !== 'active' && <button title="Re-activate" aria-label="Re-activate" className="grid h-8 w-8 place-items-center rounded-lg text-emerald-600 hover:bg-emerald-50" onClick={() => setLeaving({ s, to: 'active' })}><RotateCcw className="h-4 w-4" /></button>}
                {canDelete && <button title="Delete permanently" aria-label="Delete permanently" className="grid h-8 w-8 place-items-center rounded-lg text-red-600 hover:bg-red-50" onClick={() => { setDel(s); setConfirm(''); }}><Trash2 className="h-4 w-4" /></button>}
              </div></td></tr>))}</tbody></table></div></div>
        {!isAdmin && <p className="text-xs text-slate-500">Teacher sirf contact / roll / father name tabdeel kar sakta hai. Naya student add karne ke liye “Request New Student” istemal karein.</p>}
      </>))}

      {tab === 'add' && (
        <form onSubmit={submitNew} className="card space-y-3">
          <h3 className="font-extrabold text-navy">{isAdmin ? 'Naya student (admission)' : 'Naye student ki request (Principal approval ke baad active)'}</h3>
          <p className="text-xs text-slate-500">Student ID khud generate hoti hai. Roll number khali chorein to agla available roll number lag jayega. Student sirf select ki gayi class mein add hoga.</p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {f('full_name', 'Student Name', 'text', true)}{f('father_name', 'Father Name', 'text', true)}{f('roll_no', 'Roll Number (optional)')}
            <div><label className="label">Gender</label><select className="input" value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}><option value="">—</option>{['Male', 'Female', 'Other'].map((g) => <option key={g}>{g}</option>)}</select></div>
            {f('dob', 'Date of Birth', 'date')}{f('admission_date', 'Admission Date', 'date')}{f('parent_contact', 'Parent Contact (WhatsApp)', 'tel')}{f('contact', 'Student Contact', 'tel')}{f('previous_school', 'Previous School')}
            <div className="sm:col-span-2 lg:col-span-3"><label className="label">Address</label><input className="input" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></div>
          </div>
          <button className="btn btn-primary" disabled={busy || !cid}>{busy ? 'Saving…' : isAdmin ? 'Add Student' : 'Principal ko request bhejein'}</button>{!cid && <span className="ml-3 text-sm text-slate-500">Pehle upar se class select karein.</span>}
        </form>)}

      {tab === 'requests' && (
        <div className="card overflow-hidden !p-0"><div className="overflow-x-auto"><table className="w-full"><thead><tr>{['Student', 'Father', 'Class', 'Requested', 'Status', ''].map((h) => <th key={h} className="th">{h}</th>)}</tr></thead>
          <tbody className="divide-y divide-mint-100">{reqs.length === 0 ? <tr><td className="td text-slate-500" colSpan={6}>Koi request nahi.</td></tr> : reqs.map((r) => (
            <tr key={r.id}><td className="td font-medium">{r.full_name}</td><td className="td">{r.father_name || '—'}</td><td className="td">{cn(r.class_id)}</td><td className="td text-xs">{fmtDateTime(r.requested_at)}</td>
              <td className="td"><span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${BADGE[r.status]}`}>{r.status}</span>{r.review_note && <div className="text-[11px] text-slate-500">{r.review_note}</div>}</td>
              <td className="td">{isAdmin && r.status === 'pending' && <div className="flex gap-1.5"><button className="btn btn-primary !min-h-[34px] !px-3" onClick={() => { setRv({ r, ok: true }); setNote(''); }}>Approve</button><button className="btn btn-danger !min-h-[34px] !px-3" onClick={() => { setRv({ r, ok: false }); setNote(''); }}>Reject</button></div>}</td></tr>))}</tbody></table></div></div>)}

      <Modal open={!!editing} onClose={() => setEditing(null)} title={`Edit: ${editing?.full_name || ''}`}>
        {editing && <div className="space-y-3">{([['father_name', 'Father Name'], ['roll_no', 'Roll No'], ['parent_contact', 'Parent Contact'], ['contact', 'Student Contact'], ['address', 'Address']] as const).map(([k, l]) => <div key={k}><label className="label">{l}</label><input className="input" value={editing[k] || ''} onChange={(e) => setEditing({ ...editing, [k]: e.target.value })} /></div>)}
          <div className="flex justify-end gap-2"><button className="btn btn-ghost" onClick={() => setEditing(null)}>Cancel</button><button className="btn btn-primary" disabled={busy} onClick={saveEdit}>Save</button></div></div>}
      </Modal>
      <Modal open={!!leaving} onClose={() => setLeaving(null)} title={leaving?.to === 'active' ? 'Student dobara active karein' : leaving?.to === 'archived' ? 'Archive student' : 'Mark as Left School'}>
        {leaving && <div className="space-y-3"><p className="text-sm"><b>{leaving.s.full_name}</b> ({leaving.s.student_code})</p>
          {leaving.to !== 'active' && <><p className="rounded-xl bg-mint p-3 text-xs text-royal">Student active list aur aainda attendance se hat jayega. Uski purani attendance aur reports mehfooz rahengi.</p>
            <div><label className="label">Status</label><select className="input" value={leaving.to} onChange={(e) => setLeaving({ ...leaving, to: e.target.value })}><option value="left">Left School</option><option value="transferred">Transferred</option><option value="archived">Archived / Deactivated</option></select></div>
            <div><label className="label">Date</label><input type="date" className="input" value={lDate} max={todayPK()} onChange={(e) => setLDate(e.target.value)} /></div>
            <div><label className="label">Wajah (optional)</label><input className="input" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Jaise: family shift ho gayi" /></div></>}
          <div className="flex justify-end gap-2"><button className="btn btn-ghost" onClick={() => setLeaving(null)}>Cancel</button><button className="btn btn-primary" disabled={busy} onClick={changeStatus}>Confirm</button></div></div>}
      </Modal>
      <Modal open={!!del} onClose={() => setDel(null)} title="Permanent deletion">
        {del && <div className="space-y-3"><Msg kind="warn">Yeh <b>{del.full_name}</b> ka record aur uski <b>poori attendance history hamesha ke liye</b> mita dega. Behtar hai ke “Archive” istemal karein. Delete ka snapshot audit log mein mehfooz rehta hai.</Msg>
          <div><label className="label">Confirm karne ke liye Student ID likhein: <b>{del.student_code}</b></label><input className="input" value={confirm} onChange={(e) => setConfirm(e.target.value)} /></div>
          <div className="flex justify-end gap-2"><button className="btn btn-ghost" onClick={() => setDel(null)}>Cancel</button><button className="btn bg-red-600 text-white hover:bg-red-700" disabled={busy || confirm.trim().toLowerCase() !== del.student_code.toLowerCase()} onClick={doDelete}>Permanently delete</button></div></div>}
      </Modal>
      <Modal open={!!rv} onClose={() => setRv(null)} title={rv?.ok ? 'Request approve karein' : 'Request reject karein'}>
        {rv && <div className="space-y-3"><p className="text-sm"><b>{rv.r.full_name}</b> s/o {rv.r.father_name || '—'} → {cn(rv.r.class_id)}</p><div><label className="label">Note (optional)</label><input className="input" value={note} onChange={(e) => setNote(e.target.value)} /></div>
          <div className="flex justify-end gap-2"><button className="btn btn-ghost" onClick={() => setRv(null)}>Cancel</button><button className="btn btn-primary" disabled={busy} onClick={review}>{rv.ok ? 'Approve & add to class' : 'Reject'}</button></div></div>}
      </Modal>
    </div>
  );
}
