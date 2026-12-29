'use client';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, CalendarCheck, FileBarChart, Lock, Search, School, Users, Wallet, Award, X, Loader2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { ClassRow, classLabel, matchClasses } from '@/lib/classSearch';
import Counter from '@/components/Counter';

const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Karachi' });
type Detail = { cls: ClassRow; students: any[]; total: number; present: number; marked: number; pending: number | null; results: number };

// Class search: asli database se. Sirf login user ke apne school ki classes (RLS) aur sirf muntakhib class ke students.
export default function ClassSearch({ authed, canFin }: { authed: boolean; canFin: boolean }) {
  const [classes, setClasses] = useState<ClassRow[]>([]);
  const [loadingClasses, setLoadingClasses] = useState(false);
  const [q, setQ] = useState('');
  const [focus, setFocus] = useState(false);
  const [hi, setHi] = useState(0);
  const [submitted, setSubmitted] = useState('');
  const [picked, setPicked] = useState<ClassRow | null>(null);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const reqId = useRef(0);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!authed) { setClasses([]); return; }
    setLoadingClasses(true);
    supabase.from('classes').select('id,name,section').order('sort_order').order('name').then(({ data }) => { setClasses((data as ClassRow[]) || []); setLoadingClasses(false); });
  }, [authed]);

  useEffect(() => {
    const h = (e: MouseEvent) => { if (boxRef.current && !boxRef.current.contains(e.target as Node)) setFocus(false); };
    document.addEventListener('mousedown', h); return () => document.removeEventListener('mousedown', h);
  }, []);

  const matches = useMemo(() => matchClasses(classes, q), [classes, q]);
  const suggestions = matches.slice(0, 6);

  const open = useCallback(async (c: ClassRow) => {
    const id = ++reqId.current;
    setPicked(c); setBusy(true); setErr(''); setFocus(false); setQ(classLabel(c));
    const t = today();
    const [st, att, fees, res] = await Promise.all([
      supabase.from('students').select('id,full_name,student_code,roll_no,father_name,status', { count: 'exact' }).eq('class_id', c.id).order('roll_no').order('full_name').limit(500),
      supabase.from('attendance').select('status').eq('class_id', c.id).eq('date', t),
      canFin ? supabase.from('fees').select('balance').eq('class_id', c.id).limit(5000) : Promise.resolve({ data: null } as any),
      supabase.from('results').select('id', { count: 'exact', head: true }).eq('class_id', c.id),
    ]);
    if (id !== reqId.current) return; // purani request ka jawab ignore
    if (st.error) { setErr(st.error.message); setDetail(null); setBusy(false); return; }
    const a = (att.data || []) as any[];
    setDetail({
      cls: c, students: st.data || [], total: st.count || 0,
      present: a.filter((x) => x.status === 'present' || x.status === 'late').length, marked: a.length,
      pending: fees.data ? (fees.data as any[]).reduce((s, r) => s + Number(r.balance || 0), 0) : null,
      results: res.count || 0,
    });
    setBusy(false);
  }, [canFin]);

  const submit = () => {
    setSubmitted(q.trim());
    if (!authed) return;
    setHi(0);
    if (!q.trim()) return;
    const m = matchClasses(classes, q);
    if (m.length) open(m[0]); else { reqId.current++; setPicked(null); setDetail(null); setBusy(false); setFocus(false); }
  };
  const clear = () => { reqId.current++; setQ(''); setSubmitted(''); setPicked(null); setDetail(null); setErr(''); setBusy(false); setHi(0); };

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setHi((h) => Math.min(h + 1, suggestions.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setHi((h) => Math.max(h - 1, 0)); }
    else if (e.key === 'Escape') setFocus(false);
    else if (e.key === 'Enter') { e.preventDefault(); if (focus && suggestions[hi]) { setSubmitted(q.trim()); open(suggestions[hi]); } else submit(); }
  };

  const noMatch = authed && submitted && !picked && !busy && matchClasses(classes, submitted).length === 0;
  const siblings = picked ? classes.filter((x) => x.id !== picked.id && x.name === picked.name) : [];

  return (
    <div ref={boxRef} className="relative mx-auto w-full max-w-3xl">
      <div className="rounded-3xl bg-white/70 p-2 shadow-glow ring-1 ring-mint-200 backdrop-blur-xl transition duration-300 focus-within:scale-[1.015] focus-within:shadow-[0_28px_80px_-20px_rgba(8,127,106,.55)]">
        <div className="flex items-center gap-2 rounded-2xl bg-white px-3.5 py-2 ring-2 ring-transparent transition focus-within:ring-soft">
          <Search className="h-6 w-6 shrink-0 text-royal" aria-hidden />
          <input
            value={q} onChange={(e) => { setQ(e.target.value); setHi(0); setFocus(true); if (picked) { setPicked(null); setDetail(null); } }}
            onFocus={() => setFocus(true)} onKeyDown={onKey}
            placeholder="Search Your Class or Enter Class Number..." aria-label="Search your class"
            className="min-w-0 flex-1 bg-transparent py-3 text-base text-charcoal outline-none placeholder:text-slate-400" inputMode="search" autoComplete="off" enterKeyHint="search"
          />
          {q && <button onClick={clear} aria-label="Clear search" className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-slate-400 hover:bg-lilac hover:text-royal"><X className="h-4 w-4" /></button>}
          <button onClick={submit} className="btn btn-primary !rounded-xl !px-4 !py-2.5">Search</button>
        </div>
      </div>

      <AnimatePresence>
        {focus && authed && q.trim() && suggestions.length > 0 && (
          <motion.ul initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} role="listbox"
            className="absolute z-30 mt-2 w-full overflow-hidden rounded-2xl border border-mint-200 bg-white text-left shadow-2xl">
            {suggestions.map((s, i) => (
              <li key={s.id} role="option" aria-selected={i === hi}>
                <button onMouseEnter={() => setHi(i)} onClick={() => { setSubmitted(q.trim()); open(s); }}
                  className={`flex w-full items-center gap-3 px-4 py-3 text-left text-sm ${i === hi ? 'bg-lilac' : ''}`}>
                  <span className="grid h-8 w-8 place-items-center rounded-lg bg-royal/10 text-royal"><School className="h-4 w-4" /></span>
                  <b className="text-navy">{classLabel(s)}</b><ArrowRight className="ml-auto h-4 w-4 text-slate-300" />
                </button>
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>

      {/* Login ke baghair: data kabhi nahi dikhaya jata */}
      {!authed && submitted && (
        <div className="mt-4 rounded-2xl bg-white p-5 text-left text-charcoal shadow-xl">
          <p className="flex items-center gap-2 font-bold text-navy"><Lock className="h-4 w-4 text-royal" /> Pehle login karein</p>
          <p className="mt-1 text-sm text-slate-600">Class aur students ka data private hai aur sirf aap ke school ke account mein nazar aata hai. Login ke baad "{submitted}" search karein.</p>
          <div className="mt-3 flex flex-wrap gap-2"><Link className="btn btn-primary" href="/login?next=/">Login</Link><Link className="btn btn-ghost" href="/register">Register Your School</Link></div>
        </div>
      )}

      {authed && loadingClasses && <p className="mt-3 text-sm text-navy/70"><Loader2 className="mr-1 inline h-4 w-4 animate-spin" />Classes load ho rahi hain…</p>}
      {authed && !loadingClasses && classes.length === 0 && submitted && (
        <div className="mt-4 rounded-2xl bg-white p-5 text-left text-sm text-slate-600 shadow-xl">Abhi aap ke school mein koi class nahi. <Link className="font-semibold text-royal" href="/dashboard/classes">Classes</Link> se pehli class banayein.</div>
      )}

      {noMatch && (
        <div className="mt-4 rounded-2xl bg-white p-5 text-left shadow-xl">
          <p className="font-bold text-navy">"{submitted}" naam ki koi class nahi mili</p>
          <p className="mt-1 text-sm text-slate-600">Class ka naam ya number dobara check karein. Aap ke school ki maujooda classes:</p>
          <div className="mt-3 flex flex-wrap gap-2">{classes.slice(0, 14).map((c) => <button key={c.id} onClick={() => { setQ(classLabel(c)); setSubmitted(classLabel(c)); open(c); }} className="rounded-full bg-lilac px-3 py-1.5 text-xs font-semibold text-navy hover:bg-soft/40">{classLabel(c)}</button>)}</div>
        </div>
      )}

      {authed && (busy || detail || err) && (
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="mt-4 overflow-hidden rounded-3xl bg-white text-left text-charcoal shadow-2xl" aria-live="polite">
          <div className="flex flex-wrap items-center gap-3 bg-gradient-to-r from-[#0F1B3F] to-[#1D4ED8] px-5 py-4 text-white">
            <span className="grid h-11 w-11 place-items-center rounded-2xl bg-white/15"><School className="h-5 w-5" /></span>
            <div className="min-w-0"><div className="text-xs uppercase tracking-widest text-soft">Class dashboard</div><div className="truncate text-xl font-extrabold">{picked ? classLabel(picked) : '…'}</div></div>
            {picked && <Link href={`/dashboard/class/${picked.id}`} className="btn ml-auto bg-white !text-navy hover:bg-lilac">Open full class <ArrowRight className="h-4 w-4" /></Link>}
          </div>
          {busy && <div className="space-y-3 p-5"><div className="skeleton h-16" /><div className="skeleton h-40" /></div>}
          {err && <p className="p-5 text-sm text-red-600">{err}</p>}
          {detail && !busy && (
            <div className="p-5">
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                <Stat icon={Users} label="Registered students" value={detail.total} tone="from-[#3B5BDB] to-[#818CF8]" />
                <Stat icon={CalendarCheck} label="Present today" value={detail.present} sub={detail.marked ? `${detail.marked} marked` : 'Abhi mark nahi'} tone="from-[#24498C] to-[#5B86E0]" />
                {detail.pending !== null && <Stat icon={Wallet} label="Pending fees" value={detail.pending} prefix="PKR " tone="from-[#2E5BA8] to-[#6C8BD1]" />}
                <Stat icon={Award} label="Result entries" value={detail.results} tone="from-[#1E3A78] to-[#3D63B8]" />
              </div>
              {siblings.length > 0 && <div className="mt-4 flex flex-wrap items-center gap-2 text-xs"><span className="text-slate-500">Aur sections:</span>{siblings.map((s) => <button key={s.id} onClick={() => open(s)} className="rounded-full bg-lilac px-3 py-1 font-semibold text-navy hover:bg-soft/40">{classLabel(s)}</button>)}</div>}

              <h3 className="mt-5 flex items-center gap-2 font-bold text-navy"><Users className="h-4 w-4 text-royal" /> Students of {classLabel(detail.cls)} <span className="rounded-full bg-lilac px-2 py-0.5 text-xs">{detail.total}</span></h3>
              {detail.students.length === 0 ? <p className="mt-3 rounded-xl bg-lilac p-4 text-sm text-slate-600">Is class mein abhi koi student register nahi (ya aap ko is class ka access nahi).</p> : (
                <div className="mt-3 max-h-80 overflow-auto rounded-xl border border-mint-200">
                  <table className="w-full"><thead className="sticky top-0"><tr><th className="th">Roll</th><th className="th">Student</th><th className="th">ID</th><th className="th">Father</th><th className="th">Status</th></tr></thead>
                    <tbody className="divide-y divide-mint-100">{detail.students.map((s) => <tr key={s.id} className="hover:bg-lilac/60"><td className="td">{s.roll_no || '—'}</td><td className="td font-semibold text-navy">{s.full_name}</td><td className="td">{s.student_code}</td><td className="td">{s.father_name || '—'}</td><td className="td"><span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${s.status === 'active' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>{s.status}</span></td></tr>)}</tbody></table>
                </div>
              )}
              <div className="mt-4 flex flex-wrap gap-2 text-sm">
                {[['Attendance', 'attendance'], ['Fees', 'fees'], ['Results', 'results'], ['Timetable', 'timetable']].filter(([, k]) => k !== 'fees' || canFin).map(([l]) => <Link key={l} href={`/dashboard/class/${detail.cls.id}?tab=${l.toLowerCase()}`} className="btn btn-ghost !py-2">{l}</Link>)}
                <Link href={`/dashboard/class/${detail.cls.id}?tab=reports`} className="btn btn-ghost !py-2"><FileBarChart className="h-4 w-4" /> Class report</Link>
              </div>
            </div>
          )}
        </motion.div>
      )}
    </div>
  );
}

function Stat({ icon: I, label, value, sub, prefix, tone }: { icon: any; label: string; value: number; sub?: string; prefix?: string; tone: string }) {
  return (
    <div className="rounded-2xl border border-mint-200 p-3">
      <span className={`grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br ${tone} text-white`}><I className="h-4 w-4" /></span>
      <div className="mt-2 text-xl font-extrabold text-navy"><Counter value={value} prefix={prefix} /></div>
      <div className="text-xs text-slate-500">{label}</div>{sub && <div className="text-[11px] text-slate-400">{sub}</div>}
    </div>
  );
}
