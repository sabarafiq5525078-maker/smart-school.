'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown, Home, LogOut, Menu, Search, X } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { AppContext } from '@/components/AppContext';
import { NAV } from '@/lib/modules';
import Icon from '@/components/Icon';
import Logo, { LogoMark } from '@/components/Logo';
import GlobalSearch from '@/components/GlobalSearch';
import NotificationBell from '@/components/NotificationBell';
import ThemeToggle from '@/components/ThemeToggle';
import AnimToggle from '@/components/AnimToggle';
import { AttendanceAlerts } from '@/components/attendance/Alerts';
import IdleGuard from '@/components/IdleGuard';
import { InstallMenuItem } from '@/components/InstallApp';
import SchoolLogo from '@/components/SchoolLogo';
import { getSelectedSchool, secureSignOut, setSelectedSchool } from '@/lib/session';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter(); const path = usePathname();
  const [profile, setProfile] = useState<any>(null); const [school, setSchool] = useState<any>(null);
  const [loadErr, setLoadErr] = useState(''); const [pm, setPm] = useState(false); const [ms, setMs] = useState(false);
  const [state, setState] = useState<'loading' | 'ready' | 'noprofile'>('loading'); const [open, setOpen] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      const { data: s } = await supabase.auth.getSession();
      if (!s.session) return router.replace('/login');
      const { data: p, error: pe } = await supabase.from('profiles').select('*').eq('id', s.session.user.id).maybeSingle();
      if (!alive) return;
      if (pe) setLoadErr(pe.message);
      if (!p) return setState('noprofile');
      setProfile(p);
      if (p.school_id) {
        const { data: sc } = await supabase.from('schools').select('*').eq('id', p.school_id).maybeSingle();
        if (!alive) return;
        // School suspended ho ya school nazar na aaye => foran logout
        if (!sc) return secureSignOut('/login?reason=inactive');
        // Login par chuna hua school aur account ka school milna chahiye (defense in depth; asli rok RLS + login API hai)
        const sel = getSelectedSchool();
        if (sel && sel.code !== sc.school_code) return secureSignOut('/login?reason=mismatch');
        if (!sel) setSelectedSchool({ code: sc.school_code, name: sc.name });
        setSchool(sc);
      }
      setState('ready');
    })();
    const { data } = supabase.auth.onAuthStateChange((ev) => { if (ev === 'SIGNED_OUT') router.replace('/login'); });
    return () => { alive = false; data.subscription.unsubscribe(); };
  }, [router]);

  useEffect(() => setOpen(false), [path]);
  // Settings mein logo/naam badalne ke baad foran har jagah nazar aaye
  const refreshSchool = useCallback(async () => {
    const { data: s } = await supabase.auth.getSession(); if (!s.session) return;
    const { data: p } = await supabase.from('profiles').select('school_id').eq('id', s.session.user.id).maybeSingle();
    if (p?.school_id) { const { data: sc } = await supabase.from('schools').select('*').eq('id', p.school_id).maybeSingle(); if (sc) setSchool(sc); }
  }, []);
  const signOut = () => secureSignOut('/login');
  const expire = useCallback(() => { secureSignOut('/login?reason=idle'); }, []);
  const items = useMemo(() => NAV.filter((n) => profile && n.roles.includes(profile.role)), [profile]);

  if (state === 'loading') return <div className="grid min-h-screen place-items-center"><div className="spinner" /></div>;
  if (state === 'noprofile') return <div className="grid min-h-screen place-items-center p-6 text-center"><div className="card max-w-md"><h1 className="text-xl font-bold text-navy">Account setup incomplete</h1><p className="mt-2 text-sm text-slate-600">Is account ke saath koi school link nahi hai. School register karein ya admin se rabta karein.</p>{loadErr && <p className="mt-2 rounded bg-red-50 p-2 text-xs text-red-600">Technical error: {loadErr}</p>}<p className="mt-2 text-xs text-slate-500">Agar SQL run karne se pehle register kiya tha to Supabase → Authentication → Users se user delete kar ke dobara register karein.</p><button onClick={signOut} className="btn btn-primary mt-4">Logout</button></div></div>;

  const Side = (
    <div className="flex h-full flex-col border-r border-mint-200 bg-gradient-to-b from-white to-cream-50 text-navy/80">
      <div className="px-5 pb-3 pt-5"><Link href="/"><Logo spin={false} size={38} /></Link></div>
      {school && <div className="mx-3 mb-3 flex items-center gap-2.5 rounded-2xl border border-mint-200 bg-white/70 p-2"><SchoolLogo path={school.logo_path} name={school.name} size={40} /><div className="min-w-0"><div className="truncate text-sm font-bold text-navy">{school.name}</div><div className="truncate text-[11px] text-slate-500">{school.school_code}</div></div></div>}
      <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 pb-4">
        <Link href="/" className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition hover:bg-mint hover:text-royal"><Home className="h-[18px] w-[18px]" />Home</Link>
        {items.map((n) => {
          const active = n.href === '/dashboard' ? path === n.href : path.startsWith(n.href) || (n.href === '/dashboard/classes' && path.startsWith('/dashboard/class/'));
          return <Link key={n.href} href={n.href} className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${active ? 'bg-gradient-to-r from-royal to-soft font-semibold text-white shadow-lg shadow-royal/30' : 'hover:bg-mint hover:text-royal'}`}><Icon name={n.icon} className="h-[18px] w-[18px]" />{n.label}</Link>;
        })}
      </nav>
      <button onClick={signOut} className="m-3 flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm hover:bg-red-50 hover:text-red-600"><LogOut className="h-[18px] w-[18px]" /> Logout</button>
    </div>
  );

  return (
    <AppContext.Provider value={{ profile, school, signOut, refreshSchool }}>
      <IdleGuard minutes={school?.session_timeout_minutes || 30} onExpire={expire} />
      <div className="min-h-screen lg:flex">
        <aside className="no-print fixed inset-y-0 left-0 z-30 hidden w-64 lg:block">{Side}</aside>
        <AnimatePresence>
          {open && <>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-40 bg-navy-900/40 backdrop-blur-sm lg:hidden" onClick={() => setOpen(false)} />
            <motion.aside initial={{ x: -280 }} animate={{ x: 0 }} exit={{ x: -280 }} transition={{ type: 'tween', duration: 0.2 }} className="fixed inset-y-0 left-0 z-50 w-64 lg:hidden">{Side}</motion.aside>
          </>}
        </AnimatePresence>
        <div className="min-w-0 flex-1 lg:pl-64">
          <header className="no-print sticky top-0 z-20 border-b border-mint-200 bg-white/85 px-4 py-2.5 backdrop-blur-xl">
            <div className="flex items-center gap-3">
              <button className="lg:hidden" onClick={() => setOpen(!open)} aria-label="Menu">{open ? <X /> : <Menu />}</button>
              {school && <SchoolLogo path={school.logo_path} name={school.name} size={40} rounded="rounded-lg" />}
              <div className="min-w-0"><div className="truncate font-bold text-navy">{school?.name || 'Smart School Platform'}</div><div className="hidden truncate text-xs text-slate-500 sm:block">{school ? `School Code: ${school.school_code} · ` : ''}{new Date().toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</div></div>
              {profile.role !== 'super_admin' && <div className="mx-auto hidden w-full max-w-md md:block"><GlobalSearch role={profile.role} /></div>}
              <div className="ml-auto flex items-center gap-1 md:ml-0">
                {profile.role !== 'super_admin' && <button className="grid h-9 w-9 place-items-center rounded-full text-navy hover:bg-lilac sm:h-10 sm:w-10 md:hidden" onClick={() => setMs(!ms)} aria-label="Search"><Search className="h-5 w-5" /></button>}
                <AnimToggle className="mr-0 !h-9 !w-9 sm:mr-1 sm:!h-10 sm:!w-10" /><ThemeToggle className="mr-0 !h-9 !w-9 sm:mr-1 sm:!h-10 sm:!w-10" />
                {profile.role !== 'super_admin' && <NotificationBell />}
                <div className="relative">
                  <button onClick={() => setPm(!pm)} aria-expanded={pm} className="flex items-center gap-2 rounded-full py-1 pl-1 pr-0 hover:bg-lilac sm:pr-2">
                    <span className="grid h-9 w-9 place-items-center rounded-full bg-gradient-to-br from-gold-soft to-gold font-bold text-cream">{(profile.full_name || '?').slice(0, 1).toUpperCase()}</span>
                    <span className="hidden text-left text-xs sm:block"><span className="block max-w-[110px] truncate font-semibold text-navy">{profile.full_name}</span><span className="capitalize text-slate-500">{profile.role.replace('_', ' ')}</span></span><ChevronDown className="hidden h-4 w-4 text-slate-400 sm:block" />
                  </button>
                  {pm && <div className="fixed inset-0 z-40" onClick={() => setPm(false)} />}
                  {pm && <div className="absolute right-0 z-50 mt-2 w-52 overflow-hidden rounded-2xl border border-mint-200 bg-white p-1.5 shadow-2xl" onClick={() => setPm(false)}>
                    <Link href="/" className="block rounded-xl px-3 py-2.5 text-sm font-semibold text-navy hover:bg-lilac">Home</Link>
                    <Link href="/dashboard/security" className="block rounded-xl px-3 py-2.5 text-sm font-semibold text-navy hover:bg-lilac">My security</Link>
                    <InstallMenuItem />
                    <button onClick={signOut} className="block w-full rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-red-600 hover:bg-red-50">Logout</button></div>}
                </div>
                <Link href="/" aria-label="Smart School home" className="ml-1 hidden shrink-0 sm:block"><LogoMark size={40} /></Link>
              </div>
            </div>
            {ms && profile.role !== 'super_admin' && <div className="mt-2 md:hidden"><GlobalSearch role={profile.role} /></div>}
          </header>
          <div className="p-4 sm:p-6"><AttendanceAlerts />{children}</div>
        </div>
      </div>
    </AppContext.Provider>
  );
}
