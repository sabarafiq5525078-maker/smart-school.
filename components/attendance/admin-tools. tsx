'use client';
import { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, KeyRound, Plus, Power, Save, UserPlus } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useApp } from '@/components/AppContext';
import { ST, WEEKDAYS, addDays, addMonths, className, cleanErr, daysInMonth, fmtDateTime, fmtLong, fmtMonth, fmtShort, monthOf, rpc, todayPK } from '@/lib/attendance';
import { ClassPicker, Modal, Msg, MonthCalendar, Tabs } from '@/components/attendance/ui';

// ---------------------------------------------------------------------------
// Calendar: weekends, holidays, working-day override, attendance deadline
// ---------------------------------------------------------------------------
export function CalendarSettings() {
  const { school } = useApp();
  const [weekend, setWeekend] = useState<number[]>(school?.weekend_days ?? [0]); const [deadline, setDeadline] = useState<string>(String(school?.attendance_deadline || '10:00').slice(0, 5));
  const [month, setMonth] = useState(monthOf(todayPK())); const [cal, setCal] = useState<any[]>([]); const [hol, setHol] = useState<any[]>([]);
  const [msg, setMsg] = useState<{ k: 'ok' | 'err'; t: string } | null>(null); const [pick, setPick] = useState<string | null>(null); const [title, setTitle] = useState(''); const [kind, setKind] = useState('holiday');
  const last = `${month}-${String(daysInMonth(month)).padStart(2, '0')}`;
  const load = useCallback(async () => {
    try {
      const [c, h] = await Promise.all([rpc('attendance_calendar', { p_from: `${month}-01`, p_to: last }), supabase.from('school_holidays').select('*').gte('date', `${month}-01`).lte('date', last)]);
      setCal(c || []); setHol(h.data || []);
    } catch (e: any) { setMsg({ k: 'err', t: e.message }); }
  }, [month, last]);
  useEffect(() => { load(); }, [load]);
  const info = (d: string) => cal.find((x) => x.date === d); const holidayOf = (d: string) => hol.find((x) => x.date === d);

  async function saveSettings() {
    try { await rpc('set_attendance_settings', { p_weekend: weekend, p_deadline: deadline }); setMsg({ k: 'ok', t: 'Settings save ho gayin.' }); load(); } catch (e: any) { setMsg({ k: 'err', t: e.message }); }
  }
  async function addHoliday() {
    if (!pick || !title.trim()) return;
    const { error } = await supabase.from('school_holidays').upsert({ date: pick, title: title.trim(), kind }, { onConflict: 'school_id,date' });
    if (error) setMsg({ k: 'err', t: cleanErr(error) }); else { setPick(null); setTitle(''); load(); }
  }
  async function removeHoliday(id: string) { const { error } = await supabase.from('school_holidays').delete().eq('id', id); if (error) setMsg({ k: 'err', t: cleanErr(error) }); else { setPick(null); load(); } }
  const cur = pick ? holidayOf(pick) : null;

  return (
    <div className="space-y-4">
      {msg && <Msg kind={msg.k}>{msg.t}</Msg>}
      <div className="card space-y-3">
        <h3 className="font-extrabold text-navy">Weekly off aur deadline</h3>
        <div className="flex flex-wrap gap-2">{WEEKDAYS.map((w, i) => <button key={w} type="button" aria-pressed={weekend.includes(i)} onClick={() => setWeekend(weekend.includes(i) ? weekend.filter((x) => x !== i) : [...weekend, i])}
          className={`rounded-xl px-3 py-2 text-sm font-semibold transition ${weekend.includes(i) ? 'bg-slate-700 text-white' : 'bg-lilac text-navy hover:bg-mint-200'}`}>{w}</button>)}</div>
        <p className="text-xs text-slate-500">Dark din weekly off hain (attendance nahi lagti). Din ko school khula ho to neeche calendar mein us tareekh ko “Working day” set karein.</p>
        <div className="flex flex-wrap items-end gap-3"><div><label className="label">Attendance deadline (PKT)</label><input type="time" className="input" value={deadline} onChange={(e) => setDeadline(e.target.value)} /></div>
          <button className="btn btn-primary" onClick={saveSettings}><Save className="h-4 w-4" />Save</button></div>
        <p className="text-xs text-slate-500">Is waqt tak submit na hone wali classes Principal ke dashboard par laal “overdue” alert mein aati hain.</p>
      </div>
      <div className="card space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-extrabold text-navy">School calendar & holidays</h3>
          <div className="flex items-center gap-1.5"><button className="btn btn-ghost !px-3" aria-label="Pichla mahina" onClick={() => setMonth(addMonths(month, -1))}><ChevronLeft className="h-4 w-4" /></button><b className="min-w-[130px] text-center text-sm text-navy">{fmtMonth(month)}</b><button className="btn btn-ghost !px-3" aria-label="Agla mahina" onClick={() => setMonth(addMonths(month, 1))}><ChevronRight className="h-4 w-4" /></button></div></div>
        <MonthCalendar month={month} onPick={(d) => { setPick(d); setTitle(holidayOf(d)?.title || ''); setKind(holidayOf(d)?.kind || (info(d)?.school_day ? 'holiday' : 'working')); }}
          cellClass={(d) => { const i = info(d); return d === todayPK() ? 'border-royal bg-mint ring-2 ring-royal/30' : i && !i.school_day ? 'border-slate-200 bg-slate-200/70 text-slate-500' : i?.kind === 'working' ? 'border-emerald-200 bg-emerald-50' : 'border-mint-200 bg-white'; }}
          render={(d) => { const h = holidayOf(d); const i = info(d); return h ? <div className={`mt-0.5 truncate text-[10px] font-semibold ${h.kind === 'working' ? 'text-emerald-700' : 'text-red-600'}`}>{h.title}</div> : i && !i.school_day ? <div className="mt-0.5 text-[10px]">Weekend</div> : null; }} />
        <p className="text-xs text-slate-500">Kisi bhi tareekh par click karke holiday ya “Working day” set karein.</p>
      </div>
      <Modal open={!!pick} onClose={() => setPick(null)} title={pick ? fmtLong(pick) : ''}>
        <div className="space-y-3">
          <div><label className="label">Type</label><select className="input" value={kind} onChange={(e) => setKind(e.target.value)}><option value="holiday">Holiday (school band)</option><option value="working">Working day (weekend par school khula)</option></select></div>
          <div><label className="label">Naam / wajah</label><input className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Jaise: Eid ul Fitr, Pakistan Day" /></div>
          <div className="flex justify-between gap-2">{cur ? <button className="btn btn-danger" onClick={() => removeHoliday(cur.id)}>Hata dein</button> : <span />}<button className="btn btn-primary" onClick={addHoliday} disabled={!title.trim()}><Plus className="h-4 w-4" />Save</button></div>
        </div>
      </Modal>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Class teacher logins (server API, service-role key sirf server par)
// ---------------------------------------------------------------------------
async function api(method: string, body?: any) {
  const { data: s } = await supabase.auth.getSession();
  const r = await fetch('/api/class-teachers', { method, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${s.session?.access_token}` }, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'Request fail ho gayi.'); return j;
}
const genPass = () => { const a = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789'; const b = new Uint32Array(10); crypto.getRandomValues(b); return Array.from(b, (x) => a[x % a.length]).join('') + '#7'; };

export function TeacherLogins({ classes }: { classes: any[] }) {
  const [teachers, setTeachers] = useState<any[]>([]); const [msg, setMsg] = useState<{ k: 'ok' | 'err'; t: string } | null>(null); const [busy, setBusy] = useState(false);
  const [create, setCreate] = useState<any>(null); const [reset, setReset] = useState<any>(null); const [made, setMade] = useState<any>(null);
  const load = useCallback(async () => { try { setTeachers((await api('GET')).teachers || []); } catch (e: any) { setMsg({ k: 'err', t: e.message }); } }, []);
  useEffect(() => { load(); }, [load]);
  async function run(fn: () => Promise<any>, okText?: string) { setBusy(true); setMsg(null); try { const r = await fn(); if (okText) setMsg({ k: 'ok', t: okText }); await load(); return r; } catch (e: any) { setMsg({ k: 'err', t: e.message }); } finally { setBusy(false); } }
  return (
    <div className="space-y-3">
      <p className="text-sm text-slate-600">Har class ka apna login. Teacher login karte hi sirf apni assigned class ka data dekhta hai (database RLS + server checks se enforce).</p>
      {msg && <Msg kind={msg.k}>{msg.t}</Msg>}
      <div className="grid gap-3 md:grid-cols-2">
        {classes.map((c) => { const mine = teachers.filter((t) => t.class_ids.includes(c.id)); return (
          <div key={c.id} className="card space-y-2">
            <div className="flex items-center justify-between"><b className="text-lg text-navy">{className(c)}</b><button className="btn btn-ghost !min-h-[36px]" onClick={() => setCreate({ class_id: c.id, full_name: `${className(c)} Teacher`, email: '', password: genPass() })}><UserPlus className="h-4 w-4" />Naya login</button></div>
            {mine.length === 0 ? <p className="text-sm text-amber-700">Is class ka koi teacher login nahi.</p> : mine.map((t) => (
              <div key={t.user_id} className="flex flex-wrap items-center gap-2 rounded-xl bg-lilac/60 px-3 py-2">
                <div className="min-w-0 flex-1"><div className="truncate text-sm font-semibold text-navy">{t.full_name}</div><div className="truncate text-xs text-slate-500">{t.email}</div></div>
                {t.disabled && <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-bold text-red-700">Disabled</span>}
                <button title="Password reset" aria-label="Password reset" className="grid h-8 w-8 place-items-center rounded-lg hover:bg-white" onClick={() => setReset({ t, password: genPass() })}><KeyRound className="h-4 w-4" /></button>
                <button title={t.disabled ? 'Enable login' : 'Disable login'} aria-label="Toggle login" className="grid h-8 w-8 place-items-center rounded-lg hover:bg-white" disabled={busy} onClick={() => run(() => api('PATCH', { user_id: t.user_id, action: t.disabled ? 'activate' : 'deactivate' }), t.disabled ? 'Login enable ho gaya.' : 'Login band kar diya gaya.')}><Power className={`h-4 w-4 ${t.disabled ? 'text-emerald-600' : 'text-red-600'}`} /></button>
                <button className="text-xs font-semibold text-slate-500 hover:text-red-600" disabled={busy} onClick={() => run(() => api('PATCH', { user_id: t.user_id, action: 'unassign', class_id: c.id }), 'Class se hata diya gaya.')}>Unassign</button>
              </div>))}
          </div>); })}
      </div>
      {teachers.filter((t) => t.class_ids.length === 0).length > 0 && <div className="card"><b className="text-navy">Bina class wale teacher accounts</b>{teachers.filter((t) => t.class_ids.length === 0).map((t) => <div key={t.user_id} className="mt-2 flex flex-wrap items-center gap-2 text-sm"><span className="flex-1">{t.full_name} · {t.email}</span><ClassPicker classes={classes} value="" all="Class assign karein…" onChange={(cid) => cid && run(() => api('PATCH', { user_id: t.user_id, action: 'assign', class_id: cid }), 'Class assign ho gayi.')} /></div>)}</div>}

      <Modal open={!!create} onClose={() => setCreate(null)} title={`Naya teacher login – ${className(classes.find((c) => c.id === create?.class_id))}`}>
        {create && <div className="space-y-3">
          <div><label className="label">Teacher / Account ka naam</label><input className="input" value={create.full_name} onChange={(e) => setCreate({ ...create, full_name: e.target.value })} /></div>
          <div><label className="label">Email (login ID)</label><input className="input" type="email" value={create.email} onChange={(e) => setCreate({ ...create, email: e.target.value })} placeholder="class10.teacher@yourschool.pk" /></div>
          <div><label className="label">Password (kam az kam 10 characters, strong)</label><div className="flex gap-2"><input className="input" value={create.password} onChange={(e) => setCreate({ ...create, password: e.target.value })} /><button className="btn btn-ghost" onClick={() => setCreate({ ...create, password: genPass() })}>Generate</button></div></div>
          <div className="flex justify-end gap-2"><button className="btn btn-ghost" onClick={() => setCreate(null)}>Cancel</button>
            <button className="btn btn-primary" disabled={busy} onClick={async () => { const r = await run(() => api('POST', create)); if (r) { setMade({ ...create }); setCreate(null); } }}>Login banayein</button></div></div>}
      </Modal>
      <Modal open={!!made} onClose={() => setMade(null)} title="Login ban gaya">
        {made && <div className="space-y-2 text-sm"><Msg kind="ok">Yeh details teacher ko dein. Password dobara nahi dikhaya jayega.</Msg><div className="rounded-xl bg-lilac p-3 font-mono text-xs"><div>Class: {className(classes.find((c) => c.id === made.class_id))}</div><div>Email: {made.email}</div><div>Password: {made.password}</div></div></div>}
      </Modal>
      <Modal open={!!reset} onClose={() => setReset(null)} title={`Password reset – ${reset?.t.full_name || ''}`}>
        {reset && <div className="space-y-3"><div className="flex gap-2"><input className="input" value={reset.password} onChange={(e) => setReset({ ...reset, password: e.target.value })} /><button className="btn btn-ghost" onClick={() => setReset({ ...reset, password: genPass() })}>Generate</button></div>
          <div className="flex justify-end gap-2"><button className="btn btn-ghost" onClick={() => setReset(null)}>Cancel</button><button className="btn btn-primary" disabled={busy} onClick={async () => { const r = await run(() => api('PATCH', { user_id: reset.t.user_id, action: 'reset_password', password: reset.password }), `Naya password: ${reset.password} (teacher ko dein)`); if (r) setReset(null); }}>Reset</button></div></div>}
      </Modal>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Correction audit trail
// ---------------------------------------------------------------------------
export function CorrectionsLog({ classes }: { classes: any[] }) {
  const [cid, setCid] = useState(''); const [rows, setRows] = useState<any[]>([]); const [names, setNames] = useState<Record<string, string>>({}); const [err, setErr] = useState('');
  useEffect(() => {
    (async () => {
      let q = supabase.from('attendance_corrections').select('*').order('corrected_at', { ascending: false }).limit(300); if (cid) q = q.eq('class_id', cid);
      const { data, error } = await q; if (error) return setErr(error.message); setRows(data || []);
      const ids = Array.from(new Set((data || []).map((r: any) => r.corrected_by).filter(Boolean)));
      if (ids.length) { const { data: p } = await supabase.from('profiles').select('id,full_name').in('id', ids as string[]); setNames(Object.fromEntries((p || []).map((x: any) => [x.id, x.full_name]))); }
    })();
  }, [cid]);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2"><ClassPicker classes={classes} value={cid} onChange={setCid} all="All classes" /><span className="text-xs text-slate-500">Har correction (kis ne, kab, kya badla, wajah) yahan hamesha mehfooz rehti hai – kisi ko delete karne ki ijazat nahi.</span></div>
      {err && <Msg kind="err">{err}</Msg>}
      <div className="card overflow-hidden !p-0"><div className="overflow-x-auto"><table className="w-full"><thead><tr>{['When', 'Class', 'Student', 'Attendance date', 'Change', 'Reason', 'By'].map((h) => <th key={h} className="th">{h}</th>)}</tr></thead>
        <tbody className="divide-y divide-mint-100">{rows.length === 0 ? <tr><td className="td text-slate-500" colSpan={7}>Abhi koi correction nahi.</td></tr> : rows.map((r) => (
          <tr key={r.id}><td className="td text-xs">{fmtDateTime(r.corrected_at)}</td><td className="td">{className(classes.find((c) => c.id === r.class_id))}</td><td className="td font-medium">{r.student_name}</td><td className="td">{fmtShort(r.date)}</td>
            <td className="td">{r.old_status ? <span className={ST[r.old_status].text}>{ST[r.old_status].label}</span> : <span className="text-slate-400">—</span>} → <b className={ST[r.new_status].text}>{ST[r.new_status].label}</b></td>
            <td className="td whitespace-normal">{r.reason}</td><td className="td">{names[r.corrected_by] || '—'}</td></tr>))}</tbody></table></div></div>
    </div>
  );
}
