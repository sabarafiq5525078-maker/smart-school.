'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown, LogOut, Menu, Settings, ShieldCheck, UserRound, LayoutDashboard, X } from 'lucide-react';
import Logo from '@/components/Logo';
import ThemeToggle from '@/components/ThemeToggle';
import AnimToggle from '@/components/AnimToggle';
import Icon from '@/components/Icon';
import { NAV } from '@/lib/modules';

type L = { label: string; href: string };
const ICONS: Record<string, string> = { Students: 'Users', Teachers: 'GraduationCap', Fees: 'Wallet', Attendance: 'CalendarCheck', Results: 'Award', Reports: 'BarChart3', Settings: 'Settings' };
const permitted = (href: string, role: string | null) => { const n = NAV.find((x) => x.href === href); return !n || (!!role && n.roles.includes(role)); };

// Navigation: logo top-right (ghoomta hua). Sirf wohi links jo logged-in user ke role ko milte hain.
export default function SiteHeader({ profile, ready, onSignOut }: { profile: any; ready: boolean; onSignOut: () => void }) {
  const role: string | null = profile?.role || null;
  const [menu, setMenu] = useState<'mod' | 'user' | null>(null);
  const [mobile, setMobile] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setMenu(null); };
    const k = (e: KeyboardEvent) => e.key === 'Escape' && (setMenu(null), setMobile(false));
    document.addEventListener('mousedown', h); document.addEventListener('keydown', k);
    return () => { document.removeEventListener('mousedown', h); document.removeEventListener('keydown', k); };
  }, []);

  // Visitor ke liye module links login par le jate hain aur login ke baad wapas wahin aate hain.
  const to = (href: string) => (role || href.startsWith('#') || href === '/' ? href : `/login?next=${encodeURIComponent(href)}`);
  const mk = (label: string, href: string): L | null => (!role || permitted(href, role) ? { label, href } : null);
  const main = ([{ label: 'Home', href: '#home' }, role ? { label: 'Dashboard', href: '/dashboard' } : null, { label: 'Features', href: '#features' }, mk('Classes', '/dashboard/classes')].filter(Boolean)) as L[];
  const modules = ([
    mk('Students', '/dashboard/students'), mk('Teachers', '/dashboard/teachers'), mk('Fees', '/dashboard/fees'), mk('Attendance', '/dashboard/attendance'),
    mk('Results', '/dashboard/results'), mk('Reports', '/dashboard/reports'), mk('Settings', '/dashboard/settings'),
  ].filter(Boolean)) as L[];
  const pub: L[] = role ? [] : [{ label: 'AI', href: '#ai' }, { label: 'Pricing', href: '#pricing' }, { label: 'Contact', href: '#contact' }];
  const all = [...main, ...modules, ...pub];

  const A = ({ l, cls = '' }: { l: L; cls?: string }) => (l.href.startsWith('#') || l.href === '/'
    ? <a href={l.href} onClick={() => setMobile(false)} className={cls}>{l.label}</a>
    : <Link href={to(l.href)} onClick={() => setMobile(false)} className={cls}>{l.label}</Link>);

  return (
    <header ref={ref} className="sticky top-0 z-50 border-b border-gold/30 bg-white/80 shadow-[0_10px_30px_-22px_rgb(36_20_61/.55)] backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-2.5">
        <Link href="/" aria-label="Smart School home" className="shrink-0"><Logo size={44} /></Link>

        <nav className="ml-4 hidden items-center gap-1 text-sm font-medium text-navy/80 lg:flex" aria-label="Main">
          {main.map((l) => <A key={l.label} l={l} cls="rounded-lg px-3 py-2 transition hover:bg-mint hover:text-gold-deep" />)}
          {modules.length > 0 && (
            <div className="relative">
              <button onClick={() => setMenu(menu === 'mod' ? null : 'mod')} aria-expanded={menu === 'mod'} className="flex items-center gap-1 rounded-lg px-3 py-2 transition hover:bg-mint hover:text-gold-deep">Manage <ChevronDown className={`h-4 w-4 transition ${menu === 'mod' ? 'rotate-180' : ''}`} /></button>
              <AnimatePresence>{menu === 'mod' && (
                <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} className="absolute left-0 mt-2 grid w-60 overflow-hidden rounded-2xl border border-mint-200 bg-white p-1.5 text-charcoal shadow-2xl">
                  {modules.map((l) => <Link key={l.label} href={to(l.href)} onClick={() => setMenu(null)} className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold text-navy hover:bg-lilac"><span className="grid h-7 w-7 place-items-center rounded-lg bg-mint text-royal"><Icon name={ICONS[l.label] || 'Circle'} className="h-4 w-4" /></span>{l.label}</Link>)}
                </motion.div>)}</AnimatePresence>
            </div>
          )}
          {pub.map((l) => <A key={l.label} l={l} cls="rounded-lg px-3 py-2 transition hover:bg-mint hover:text-gold-deep" />)}
        </nav>

        <div className="ml-auto flex items-center gap-2.5 sm:gap-3">
          {!ready ? <div className="skeleton h-9 w-24 opacity-30" /> : profile ? (
            <div className="relative">
              <button onClick={() => setMenu(menu === 'user' ? null : 'user')} aria-expanded={menu === 'user'} className="flex items-center gap-2 rounded-full bg-mint py-1 pl-1 pr-3 text-sm text-navy hover:bg-mint-100">
                <span className="grid h-8 w-8 place-items-center rounded-full bg-gradient-to-br from-gold-soft to-gold font-bold text-[#0F1B3F]">{(profile.full_name || '?').slice(0, 1).toUpperCase()}</span>
                <span className="hidden max-w-[120px] truncate font-semibold sm:block">{profile.full_name}</span><ChevronDown className="h-4 w-4" />
              </button>
              <AnimatePresence>{menu === 'user' && (
                <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} className="absolute right-0 mt-2 w-60 overflow-hidden rounded-2xl border border-mint-200 bg-white p-1.5 text-charcoal shadow-2xl">
                  <div className="px-3 py-2"><div className="truncate font-bold text-navy">{profile.full_name}</div><div className="text-xs capitalize text-slate-500">{String(profile.role).replace('_', ' ')}</div></div>
                  <Link href="/dashboard" className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold text-navy hover:bg-lilac"><LayoutDashboard className="h-4 w-4" /> Dashboard</Link>
                  <Link href="/dashboard/security" className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold text-navy hover:bg-lilac"><ShieldCheck className="h-4 w-4" /> My security</Link>
                  {permitted('/dashboard/settings', role) && <Link href="/dashboard/settings" className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold text-navy hover:bg-lilac"><Settings className="h-4 w-4" /> Settings</Link>}
                  <button onClick={onSignOut} className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-red-600 hover:bg-red-50"><LogOut className="h-4 w-4" /> Logout</button>
                </motion.div>)}</AnimatePresence>
            </div>
          ) : (
            <>
              <Link href="/login" className="hidden items-center gap-1.5 text-sm font-semibold text-navy hover:text-gold-deep sm:flex"><UserRound className="h-4 w-4" /> Login</Link>
              <Link href="/register" className="btn btn-primary hidden !py-2 md:inline-flex">Register Your School</Link>
            </>
          )}
          <AnimToggle />
          <ThemeToggle />
          <button className="grid h-10 w-10 place-items-center rounded-xl text-navy hover:bg-mint lg:hidden" onClick={() => setMobile(!mobile)} aria-label="Menu" aria-expanded={mobile}>{mobile ? <X /> : <Menu />}</button>
        </div>
      </div>

      <AnimatePresence>{mobile && (
        <motion.nav initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden border-t border-mint-200 lg:hidden" aria-label="Mobile">
          <div className="grid grid-cols-2 gap-1 p-3">
            {all.map((l) => <A key={l.label} l={l} cls="rounded-xl px-3 py-3 text-sm font-semibold text-navy hover:bg-mint" />)}
            {!profile && ready && <><Link href="/login" className="rounded-xl px-3 py-3 text-sm font-semibold text-navy hover:bg-mint">Login</Link><Link href="/register" className="btn btn-primary">Register Your School</Link></>}
          </div>
        </motion.nav>)}</AnimatePresence>
    </header>
  );
}
