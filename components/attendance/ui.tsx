'use client';
import { ReactNode, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { MessageCircle, Phone, Printer, FileSpreadsheet, X } from 'lucide-react';
import { useApp } from '@/components/AppContext';
import { downloadExcel } from '@/lib/print';
import { STATUSES, ST, nowPK, absentMessage, fmtLong, fmtShort, monthStart, daysInMonth, weekday, phoneIntl, printReport, sanitizeFile, waLink, WEEKDAYS } from '@/lib/attendance';

export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  useEffect(() => { if (!open) return; const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose(); window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h); }, [open, onClose]);
  return (
    <AnimatePresence>
      {open && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[60] flex items-end justify-center bg-navy-900/50 p-0 backdrop-blur-sm sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
          <motion.div initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 40, opacity: 0 }} role="dialog" aria-modal="true" aria-label={title}
            className={`max-h-[92vh] w-full overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl ${wide ? 'sm:max-w-4xl' : 'sm:max-w-lg'}`}>
            <div className="mb-3 flex items-start justify-between gap-3"><h3 className="text-lg font-extrabold text-navy">{title}</h3><button onClick={onClose} aria-label="Close" className="grid h-9 w-9 shrink-0 place-items-center rounded-full hover:bg-lilac"><X className="h-5 w-5" /></button></div>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function LiveClock() {
  const [t, setT] = useState(nowPK());
  useEffect(() => { const i = setInterval(() => setT(nowPK()), 1000); return () => clearInterval(i); }, []);
  return <span className="tabular-nums">{t}</span>;
}

export function Msg({ kind = 'info', children }: { kind?: 'info' | 'ok' | 'err' | 'warn'; children: ReactNode }) {
  const c = { info: 'bg-slate-100 text-slate-700', ok: 'bg-emerald-50 text-emerald-800', err: 'bg-red-50 text-red-700', warn: 'bg-amber-50 text-amber-800' }[kind];
  return <p role={kind === 'err' ? 'alert' : 'status'} className={`rounded-xl p-3 text-sm ${c}`}>{children}</p>;
}

export function Tabs({ tabs, value, onChange }: { tabs: [string, string, ReactNode?][]; value: string; onChange: (k: string) => void }) {
  return (
    <div className="flex gap-2 overflow-x-auto pb-1" role="tablist">
      {tabs.map(([k, l, ic]) => <button key={k} role="tab" aria-selected={value === k} onClick={() => onChange(k)}
        className={`flex items-center gap-1.5 whitespace-nowrap rounded-xl px-4 py-2 text-sm font-semibold transition ${value === k ? 'bg-gradient-to-r from-royal to-soft text-white shadow-lg shadow-royal/30' : 'bg-white text-slate-600 hover:bg-lilac'}`}>{ic}{l}</button>)}
    </div>
  );
}

export function ClassPicker({ classes, value, onChange, all }: { classes: any[]; value: string; onChange: (v: string) => void; all?: string }) {
  return (
    <select className="input !w-auto" value={value} onChange={(e) => onChange(e.target.value)} aria-label="Class">
      <option value="">{all || 'Select class…'}</option>
      {classes.map((c) => <option key={c.id} value={c.id}>{`${c.name} ${c.section || ''}`.trim()}</option>)}
    </select>
  );
}

export function Stat({ label, value, sub, tone = 'slate', onClick, active }: { label: string; value: ReactNode; sub?: string; tone?: 'slate' | 'present' | 'absent' | 'late' | 'leave' | 'brand'; onClick?: () => void; active?: boolean }) {
  const t = { slate: 'text-navy bg-white', brand: 'text-royal bg-mint', present: 'text-emerald-700 bg-emerald-50', absent: 'text-red-700 bg-red-50', late: 'text-amber-700 bg-amber-50', leave: 'text-sky-700 bg-sky-50' }[tone];
  const Tag: any = onClick ? 'button' : 'div';
  return (
    <Tag onClick={onClick} className={`rounded-2xl border p-3 text-left shadow-sm transition ${t} ${onClick ? 'cursor-pointer hover:-translate-y-0.5 hover:shadow-md' : ''} ${active ? 'ring-4 ring-royal/20 border-royal' : 'border-mint-200/70'}`}>
      <div className="text-2xl font-extrabold leading-none">{value}</div>
      <div className="mt-1 text-xs font-semibold opacity-80">{label}</div>
      {sub && <div className="text-[11px] opacity-60">{sub}</div>}
    </Tag>
  );
}

export function StatusPill({ s }: { s?: string | null }) {
  if (!s) return <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs text-slate-400">Not marked</span>;
  const x = ST[s]; return <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${x.soft} ${x.text}`}>{x.label}</span>;
}

// ---------------------------------------------------------------------------
// Status ke hisab se students ki list: naam, roll, ID, remarks, parent ko call / WhatsApp.
// rows: attendance_day_detail().rows
// ---------------------------------------------------------------------------
export function StatusLists({ rows, date, className: cname, initial = 'absent' }: { rows: any[]; date: string; className: string; initial?: string }) {
  const { school } = useApp(); const [tab, setTab] = useState(initial);
  const counts = useMemo(() => Object.fromEntries(STATUSES.map((s) => [s.key, rows.filter((r) => r.status === s.key).length])), [rows]);
  const list = rows.filter((r) => r.status === tab);
  const head = ['#', 'Student Name', 'Roll No', 'Student ID', 'Remarks'];
  const data = list.map((r, i) => [i + 1, r.full_name, r.roll_no || '', r.student_code, r.remarks || '']);
  const title = `${ST[tab].label} Students – ${cname}`;
  const file = sanitizeFile(`${tab}-${cname}-${date}`);
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {STATUSES.map((s) => <Stat key={s.key} label={s.label} value={counts[s.key]} tone={s.key} onClick={() => setTab(s.key)} active={tab === s.key} />)}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-sm"><b className="text-navy">{ST[tab].label}: {list.length}</b> <span className="text-slate-500">· {cname} · {fmtLong(date)}</span></div>
        <div className="no-print flex gap-2">
          <button className="btn btn-ghost !min-h-[38px]" onClick={() => printReport({ school: school?.name || '', title, meta: [['Class', cname], ['Date', fmtLong(date)]], summary: [[ST[tab].label, list.length]], headers: head, rows: data })}><Printer className="h-4 w-4" />Print / PDF</button>
          <button className="btn btn-ghost !min-h-[38px]" onClick={() => downloadExcel(file, title, head, data)}><FileSpreadsheet className="h-4 w-4" />Excel</button>
        </div>
      </div>
      {list.length === 0 ? <p className="rounded-xl bg-slate-50 p-6 text-center text-sm text-slate-500">Is status ka koi student nahi.</p> : (
        <div className="divide-y divide-mint-100 overflow-hidden rounded-2xl border border-mint-200">
          {list.map((r, i) => {
            const phone = r.parent_contact || r.contact; const wa = waLink(phone, absentMessage(school?.name || 'School', r.full_name, date));
            return (
              <div key={r.student_id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3">
                <span className="w-6 text-sm text-slate-400">{i + 1}</span>
                <div className="min-w-[160px] flex-1"><div className="font-semibold text-navy">{r.full_name}</div><div className="text-xs text-slate-500">Roll {r.roll_no || '—'} · ID {r.student_code}{r.father_name ? ` · s/o ${r.father_name}` : ''}</div></div>
                {r.remarks && <span className="text-xs italic text-slate-500">“{r.remarks}”</span>}
                {tab === 'absent' && phone && (
                  <div className="no-print flex gap-1.5">
                    <a className="grid h-9 w-9 place-items-center rounded-full bg-sky-50 text-sky-600 hover:bg-sky-100" href={`tel:+${phoneIntl(phone)}`} aria-label={`Call ${r.full_name} parent`}><Phone className="h-4 w-4" /></a>
                    {wa && <a className="grid h-9 w-9 place-items-center rounded-full bg-emerald-50 text-emerald-600 hover:bg-emerald-100" href={wa} target="_blank" rel="noreferrer" aria-label={`WhatsApp ${r.full_name} parent`}><MessageCircle className="h-4 w-4" /></a>}
                  </div>)}
              </div>);
          })}
        </div>)}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Month calendar grid (Monday-first nahi, Pakistan school ke liye Sunday-first). renderDay har date ke andar content deta hai.
// ---------------------------------------------------------------------------
export function MonthCalendar({ month, render, onPick, cellClass }: { month: string; render?: (date: string) => ReactNode; onPick?: (date: string) => void; cellClass?: (date: string) => string }) {
  const first = monthStart(month); const lead = weekday(first); const n = daysInMonth(month);
  const cells: (string | null)[] = [...Array(lead).fill(null), ...Array.from({ length: n }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`)];
  while (cells.length % 7) cells.push(null);
  return (
    <div className="overflow-x-auto"><div className="min-w-[520px]">
      <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-bold uppercase tracking-wide text-slate-400">{WEEKDAYS.map((w) => <div key={w} className="py-1">{w.slice(0, 3)}</div>)}</div>
      <div className="grid grid-cols-7 gap-1">
        {cells.map((d, i) => d ? (
          <button key={d} type="button" disabled={!onPick} onClick={() => onPick?.(d)} aria-label={fmtShort(d)} className={`min-h-[64px] rounded-xl border p-1.5 text-left transition ${onPick ? 'hover:border-royal hover:shadow' : ''} ${cellClass?.(d) || 'border-mint-200 bg-white'}`}>
            <div className="text-xs font-bold">{Number(d.slice(8))}</div>{render?.(d)}
          </button>) : <div key={`e${i}`} />)}
      </div>
    </div></div>
  );
}
