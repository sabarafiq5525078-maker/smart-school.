'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { School } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useApp } from '@/components/AppContext';
import { MODULES, ADMIN } from '@/lib/modules';
import ResourcePage from '@/components/ResourcePage';

export default function ClassesPage() {
  const { profile } = useApp(); const [cls, setCls] = useState<any[]>([]);
  useEffect(() => { supabase.from('classes').select('id,name,section').order('sort_order').then(({ data }) => setCls(data || [])); }, []);
  return (
    <div className="space-y-6">
      <div><h1 className="text-2xl font-extrabold text-navy">Classes</h1><p className="text-sm text-slate-500">Class par click karein – sirf us class ka students, attendance, fees, timetable, exams aur results nazar aayega.</p></div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {cls.map((c) => <Link key={c.id} href={`/dashboard/class/${c.id}`} className="card flex items-center gap-3"><span className="grid h-11 w-11 place-items-center rounded-xl bg-royal/10 text-royal"><School className="h-5 w-5" /></span><div><b className="text-navy">{c.name}</b><div className="text-xs text-slate-500">{c.section ? `Section ${c.section}` : 'Open class'}</div></div></Link>)}
        {cls.length === 0 && <p className="text-sm text-slate-500">Abhi koi class nahi. Neeche se banayein (jaise Class 1, Class 2…).</p>}
      </div>
      {ADMIN.includes(profile.role) && <ResourcePage mod={MODULES.classes} embedded />}
    </div>
  );
}
