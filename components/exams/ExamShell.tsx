'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { CalendarRange, ClipboardCheck, ClipboardList, FileStack } from 'lucide-react';
import { useApp } from '@/components/AppContext';
import { STAFF } from '@/lib/modules';

// Examination ke chaaron hisson ka common sar + sub-menu
const TABS = [
  { href: '/dashboard/exams', label: 'Dashboard', Icon: ClipboardList, staffOnly: false },
  { href: '/dashboard/date-sheets', label: 'Date Sheets', Icon: CalendarRange, staffOnly: false },
  { href: '/dashboard/question-papers', label: 'Question Papers', Icon: FileStack, staffOnly: true },
  { href: '/dashboard/exam-results', label: 'Marks & Result Cards', Icon: ClipboardCheck, staffOnly: false },
];

export default function ExamShell({ title, desc, children }: { title: string; desc: string; children: React.ReactNode }) {
  const path = usePathname(); const { profile } = useApp();
  const staff = STAFF.includes(profile?.role) && profile?.role !== 'accountant';
  return (
    <div className="space-y-5">
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#0F1B3F] to-[#1D4ED8] p-5 text-white shadow-glow">
        <ClipboardList className="pointer-events-none absolute -right-3 -top-3 h-32 w-32 text-white/10" />
        <h1 className="text-2xl font-extrabold sm:text-3xl">{title}</h1><p className="mt-1 max-w-2xl text-sm text-white/85">{desc}</p>
      </div>
      <nav className="no-print flex gap-2 overflow-x-auto pb-1" aria-label="Examination sections">
        {TABS.filter((t) => !t.staffOnly || staff).map(({ href, label, Icon }) => (
          <Link key={href} href={href} className={`inline-flex items-center gap-2 whitespace-nowrap rounded-xl px-4 py-2 text-sm font-semibold transition ${path === href ? 'bg-gradient-to-r from-royal to-soft text-white shadow-lg shadow-royal/30' : 'bg-white text-slate-600 hover:bg-lilac'}`}><Icon className="h-4 w-4" />{label}</Link>
        ))}
      </nav>
      {children}
    </div>
  );
}
