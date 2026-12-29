'use client';
import Link from 'next/link';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight } from 'lucide-react';
import { useOverview } from '@/lib/useOverview';
import { stepStates } from '@/lib/registration';

/** Admin-only strip on the dashboard: shows registration progress until all 3 steps are done.
 *  A brand-new school (no class yet) is sent to the registration hub once per browser session. */
export default function RegistrationBanner() {
  const { data } = useOverview(); const router = useRouter();
  useEffect(() => {
    if (!data || data.classes.length > 0) return;
    try { if (sessionStorage.getItem('ss_reg_redirect')) return; sessionStorage.setItem('ss_reg_redirect', '1'); } catch { return; }
    router.replace('/dashboard/registration');
  }, [data, router]);
  if (!data) return null;
  const st = stepStates(data); if (st.done === 3) return null;
  const next = st.klass !== 'done' ? { t: 'Register Your Class', h: '/dashboard/registration/class' } : { t: 'Register Your Students', h: '/dashboard/registration/students' };
  return (
    <div className="card flex flex-wrap items-center gap-4 !border-gold/50">
      <div className="min-w-[200px] flex-1"><p className="text-xs font-bold uppercase tracking-[.16em] text-gold-deep">Setup progress · {st.done} of 3 steps</p>
        <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-[rgb(var(--field))]" role="progressbar" aria-valuenow={st.percent} aria-valuemin={0} aria-valuemax={100}><div className="reg-fill h-full rounded-full" style={{ width: `${st.percent}%` }} /></div></div>
      <Link href={next.h} className="btn btn-primary">{next.t}<ArrowRight className="h-4 w-4" /></Link>
    </div>
  );
}
