import Link from 'next/link';
import Logo from '@/components/Logo';
import ThemeToggle from '@/components/ThemeToggle';
import AnimToggle from '@/components/AnimToggle';
export default function AuthShell({ title, subtitle, children, wide, icon }: { title: string; subtitle?: string; children: React.ReactNode; wide?: boolean; icon?: React.ReactNode }) {
  return (
    <main className="hero-bg relative grid min-h-screen place-items-center px-4 py-10">
      <div className="absolute right-4 top-4 flex gap-2"><AnimToggle /><ThemeToggle /></div>
      <div className={`w-full min-w-0 ${wide ? 'max-w-2xl' : 'max-w-md'}`}>
        <Link href="/" className="mb-6 flex justify-center"><Logo size={52} /></Link>
        <div className="card !border-gold/40 !p-5 sm:!p-8">
          {icon && <div className="mb-3 flex justify-center">{icon}</div>}
          <h1 className="font-display text-2xl font-bold text-navy">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
          <div className="mt-6">{children}</div>
        </div>
      </div>
    </main>
  );
}
