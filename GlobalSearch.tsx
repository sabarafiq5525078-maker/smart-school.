'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { GraduationCap, Loader2, School, Search, Users, X } from 'lucide-react';
import { supabase } from '@/lib/supabase';

type Hit = { key: string; label: string; sub: string; href: string; kind: 'student' | 'teacher' | 'class' };

// Global search: students, teachers aur classes. Query hamesha RLS se guzarti hai, is liye sirf aap ke school ka data milta hai.
export default function GlobalSearch({ role }: { role: string }) {
  const router = useRouter();
  const [q, setQ] = useState(''); const [hits, setHits] = useState<Hit[]>([]); const [busy, setBusy] = useState(false); const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null); const seq = useRef(0);
  const staff = ['school_owner', 'administrator', 'principal', 'accountant', 'teacher'].includes(role);

  useEffect(() => {
    const h = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', h); return () => document.removeEventListener('mousedown', h);
  }, []);

  useEffect(() => {
    const s = q.replace(/[,()%*]/g, ' ').trim();
    if (s.length < 2) { setHits([]); setBusy(false); return; }
    const id = ++seq.current; setBusy(true);
    const t = setTimeout(async () => {
      const [st, te, cl] = await Promise.all([
        supabase.from('students').select('id,full_name,student_code,class_id,classes(name,section)').or(`full_name.ilike.%${s}%,student_code.ilike.%${s}%,father_name.ilike.%${s}%`).limit(6),
        staff ? supabase.from('teachers').select('id,full_name,teacher_code').or(`full_name.ilike.%${s}%,teacher_code.ilike.%${s}%`).limit(4) : Promise.resolve({ data: [] } as any),
        supabase.from('classes').select('id,name,section').ilike('name', `%${s}%`).limit(4),
      ]);
      if (id !== seq.current) return;
      const out: Hit[] = [
        ...(cl.data || []).map((c: any) => ({ key: 'c' + c.id, label: `${c.name} ${c.section}`.trim(), sub: 'Class', href: `/dashboard/class/${c.id}`, kind: 'class' as const })),
        ...(st.data || []).map((x: any) => ({ key: 's' + x.id, label: x.full_name, sub: `${x.student_code} · ${x.classes ? `${x.classes.name} ${x.classes.section}`.trim() : ''}`, href: `/dashboard/class/${x.class_id}?tab=students`, kind: 'student' as const })),
        ...(te.data || []).map((x: any) => ({ key: 't' + x.id, label: x.full_name, sub: `Teacher · ${x.teacher_code}`, href: '/dashboard/teachers', kind: 'teacher' as const })),
      ];
      setHits(out); setBusy(false);
    }, 250);
    return () => clearTimeout(t);
  }, [q, staff]);

  const Ic = { student: Users, teacher: GraduationCap, class: School } as const;
  return (
    <div ref={box} className="relative w-full max-w-md">
      <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
      <input value={q} onChange={(e) => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} placeholder="Search students, teachers, classes…" aria-label="Global search" className="input !rounded-full !bg-lilac/70 !pl-9 !pr-9" />
      {busy ? <Loader2 className="absolute right-3 top-2.5 h-4 w-4 animate-spin text-royal" /> : q && <button onClick={() => { setQ(''); setHits([]); }} aria-label="Clear" className="absolute right-3 top-2.5 text-slate-400 hover:text-royal"><X className="h-4 w-4" /></button>}
      {open && q.trim().length >= 2 && (
        <div className="pop-in absolute z-50 mt-2 max-h-96 w-full overflow-auto rounded-2xl border border-mint-200 bg-white p-1.5 shadow-2xl">
          {hits.length === 0 && !busy && <p className="px-3 py-4 text-sm text-slate-500">Kuch nahi mila.</p>}
          {hits.map((h) => { const I = Ic[h.kind]; return (
            <button key={h.key} onClick={() => { setOpen(false); setQ(''); router.push(h.href); }} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-lilac">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-royal/10 text-royal"><I className="h-4 w-4" /></span>
              <span className="min-w-0"><b className="block truncate text-sm text-navy">{h.label}</b><span className="block truncate text-xs text-slate-500">{h.sub}</span></span>
            </button>); })}
        </div>
      )}
    </div>
  );
}
