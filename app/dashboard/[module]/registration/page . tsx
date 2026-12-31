'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ArrowRight, Building2, CheckCircle2, Layers, Lock, UserPlus } from 'lucide-react';
import { useApp } from '@/components/AppContext';
import { StepThread, SeatBar } from '@/components/registration/ui';
import { useOverview, signedUrl } from '@/lib/useOverview';
import { classLabel, stepStates, type StepState } from '@/lib/registration';
import { ADMIN } from '@/lib/modules';

function RegCard({ n, state, icon: Icon, title, text, stat, href, cta, lockedNote }: { n: number; state: StepState; icon: any; title: string; text: string; stat: React.ReactNode; href: string; cta: string; lockedNote: string }) {
  const locked = state === 'locked';
  return (
    <article className={`reg-card card flex flex-col ${locked ? 'reg-locked' : ''} ${state === 'current' ? 'reg-current' : ''}`} style={{ animationDelay: `${n * 90}ms` }} aria-labelledby={`reg-h-${n}`}>
      <div className="flex items-start justify-between">
        <span className={`reg-medal ${state}`}><Icon className="h-8 w-8" strokeWidth={1.8} /></span>
        <span className={`rounded-full border px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide ${state === 'done' ? 'border-gold/60 bg-gold/15 text-gold-deep' : state === 'current' ? 'border-royal/60 bg-royal/20 text-royal' : 'border-mint-200 text-slate-500'}`}>
          {state === 'done' ? <span className="inline-flex items-center gap-1"><CheckCircle2 className="h-3.5 w-3.5" />Completed</span> : state === 'current' ? 'Next step' : <span className="inline-flex items-center gap-1"><Lock className="h-3 w-3" />Locked</span>}
        </span>
      </div>
      <p className="mt-5 text-xs font-bold uppercase tracking-[.16em] text-slate-500">Step {n}</p>
      <h2 id={`reg-h-${n}`} className="font-display text-2xl font-bold text-navy">{title}</h2>
      <p className="mt-2 text-sm text-slate-600">{text}</p>
      <div className="mt-4 rounded-xl border border-mint-200/70 bg-[rgb(var(--field))] px-3 py-2.5 text-sm text-slate-700">{stat}</div>
      <div className="mt-auto pt-5">
        {locked ? <><button className="btn btn-ghost w-full opacity-60" disabled aria-describedby={`reg-n-${n}`}>{cta}</button><p id={`reg-n-${n}`} className="mt-2 text-center text-xs text-slate-500">{lockedNote}</p></>
          : <Link href={href} className={`btn w-full ${state === 'current' ? 'btn-primary' : 'btn-ghost'}`}>{cta}<ArrowRight className="h-4 w-4" /></Link>}
      </div>
    </article>
  );
}

export default function RegistrationHub() {
  const { profile } = useApp();
  const { data, error, loading } = useOverview();
  const [logo, setLogo] = useState('');
  useEffect(() => { signedUrl(data?.school.logo_path).then(setLogo); }, [data?.school.logo_path]);
  if (profile && !ADMIN.includes(profile.role)) return <div className="card">Only the School Owner, Administrator or Principal can use school registration.</div>;
  if (loading) return <div className="space-y-4" aria-busy="true"><div className="h-28 animate-pulse rounded-2xl bg-slate-100" /><div className="grid gap-4 md:grid-cols-3">{[0, 1, 2].map((i) => <div key={i} className="h-72 animate-pulse rounded-2xl bg-slate-100" />)}</div></div>;
  if (error || !data) return <div role="alert" className="card border-red-400/50 text-sm text-red-600">{error || 'Could not load registration progress.'}</div>;

  const st = stepStates(data); const nClasses = data.classes.length;
  const sections = new Set(data.classes.map((c) => c.name)).size;
  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center gap-4">
        {logo ? <img src={logo} alt="" className="h-16 w-16 rounded-2xl border border-gold/50 bg-[rgb(var(--field))] object-cover" /> : <span className="grid h-16 w-16 place-items-center rounded-2xl border border-gold/50 bg-[rgb(var(--field))] text-gold"><Building2 className="h-8 w-8" /></span>}
        <div className="min-w-0"><p className="text-xs font-bold uppercase tracking-[.18em] text-gold-deep">School registration</p>
          <h1 className="font-display text-2xl font-bold text-navy sm:text-3xl">{data.school.name}</h1>
          <p className="text-sm text-slate-600">Complete the three steps below to get your school ready.</p></div>
      </header>

      <section className="card"><StepThread percent={st.percent} steps={[
        { label: 'Register School', hint: 'School profile', state: st.school }, { label: 'Register Class', hint: `${nClasses} registered`, state: st.klass }, { label: 'Register Students', hint: `${data.students_total} registered`, state: st.students }]} />
        {st.done === 3 && <p className="mt-4 text-center text-sm font-semibold text-gold-deep">All three steps are complete. You can keep adding classes and students at any time.</p>}</section>

      <div className="grid gap-5 md:grid-cols-3">
        <RegCard n={1} state={st.school} icon={Building2} title="Register Your School" text="Your school profile, logo, principal and login details are saved." href="/dashboard/settings" cta="View school profile" lockedNote=""
          stat={<><b className="text-ivory">{data.school.name}</b><br /><span className="text-xs">Code {data.school.school_code}{data.school.username ? ` · @${data.school.username}` : ''}</span></>} />
        <RegCard n={2} state={st.klass} icon={Layers} title="Register Your Class" text="Create classes and sections with a class teacher, academic year and capacity." href="/dashboard/registration/class" cta={nClasses ? 'Add more classes' : 'Register Your Class'} lockedNote="Register your school first."
          stat={nClasses ? <><b className="text-ivory">{nClasses}</b> section{nClasses === 1 ? '' : 's'} in <b className="text-ivory">{sections}</b> class{sections === 1 ? '' : 'es'}</> : 'No classes registered yet'} />
        <RegCard n={3} state={st.students} icon={UserPlus} title="Register Your Students" text="Choose school, class and section, then add each student with parent details." href="/dashboard/registration/students" cta={data.students_total ? 'Register more students' : 'Register Your Students'} lockedNote="Register at least one class first."
          stat={data.students_total ? <><b className="text-ivory">{data.students_total}</b> student{data.students_total === 1 ? '' : 's'} registered</> : 'No students registered yet'} />
      </div>

      {nClasses > 0 && (
        <section className="card" aria-labelledby="cls-h">
          <h2 id="cls-h" className="font-display text-xl font-bold text-navy">Your classes</h2>
          <div className="mt-3 overflow-x-auto"><table className="w-full min-w-[560px] text-left text-sm">
            <thead><tr className="text-xs uppercase tracking-wide text-gold-deep"><th className="th">Class</th><th className="th">Class teacher</th><th className="th">Year</th><th className="th">Students / capacity</th></tr></thead>
            <tbody>{data.classes.map((c) => (
              <tr key={c.id} className="tr"><td className="td font-semibold text-ivory"><Link className="hover:text-gold" href={`/dashboard/class/${c.id}`}>{classLabel(c)}</Link></td><td className="td">{c.class_teacher_name || '—'}</td><td className="td">{c.academic_year || '—'}</td><td className="td"><SeatBar used={c.students} capacity={c.capacity} /></td></tr>))}</tbody>
          </table></div>
        </section>
      )}
    </div>
  );
}
'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ArrowRight, Building2, CheckCircle2, Layers, Lock, UserPlus } from 'lucide-react';
import { useApp } from '@/components/AppContext';
import { StepThread, SeatBar } from '@/components/registration/ui';
import { useOverview, signedUrl } from '@/lib/useOverview';
import { classLabel, stepStates, type StepState } from '@/lib/registration';
import { ADMIN } from '@/lib/modules';

function RegCard({ n, state, icon: Icon, title, text, stat, href, cta, lockedNote }: { n: number; state: StepState; icon: any; title: string; text: string; stat: React.ReactNode; href: string; cta: string; lockedNote: string }) {
  const locked = state === 'locked';
  return (
    <article className={`reg-card card flex flex-col ${locked ? 'reg-locked' : ''} ${state === 'current' ? 'reg-current' : ''}`} style={{ animationDelay: `${n * 90}ms` }} aria-labelledby={`reg-h-${n}`}>
      <div className="flex items-start justify-between">
        <span className={`reg-medal ${state}`}><Icon className="h-8 w-8" strokeWidth={1.8} /></span>
        <span className={`rounded-full border px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide ${state === 'done' ? 'border-gold/60 bg-gold/15 text-gold-deep' : state === 'current' ? 'border-royal/60 bg-royal/20 text-royal' : 'border-mint-200 text-slate-500'}`}>
          {state === 'done' ? <span className="inline-flex items-center gap-1"><CheckCircle2 className="h-3.5 w-3.5" />Completed</span> : state === 'current' ? 'Next step' : <span className="inline-flex items-center gap-1"><Lock className="h-3 w-3" />Locked</span>}
        </span>
      </div>
      <p className="mt-5 text-xs font-bold uppercase tracking-[.16em] text-slate-500">Step {n}</p>
      <h2 id={`reg-h-${n}`} className="font-display text-2xl font-bold text-navy">{title}</h2>
      <p className="mt-2 text-sm text-slate-600">{text}</p>
      <div className="mt-4 rounded-xl border border-mint-200/70 bg-[rgb(var(--field))] px-3 py-2.5 text-sm text-slate-700">{stat}</div>
      <div className="mt-auto pt-5">
        {locked ? <><button className="btn btn-ghost w-full opacity-60" disabled aria-describedby={`reg-n-${n}`}>{cta}</button><p id={`reg-n-${n}`} className="mt-2 text-center text-xs text-slate-500">{lockedNote}</p></>
          : <Link href={href} className={`btn w-full ${state === 'current' ? 'btn-primary' : 'btn-ghost'}`}>{cta}<ArrowRight className="h-4 w-4" /></Link>}
      </div>
    </article>
  );
}

export default function RegistrationHub() {
  const { profile } = useApp();
  const { data, error, loading } = useOverview();
  const [logo, setLogo] = useState('');
  useEffect(() => { signedUrl(data?.school.logo_path).then(setLogo); }, [data?.school.logo_path]);
  if (profile && !ADMIN.includes(profile.role)) return <div className="card">Only the School Owner, Administrator or Principal can use school registration.</div>;
  if (loading) return <div className="space-y-4" aria-busy="true"><div className="h-28 animate-pulse rounded-2xl bg-slate-100" /><div className="grid gap-4 md:grid-cols-3">{[0, 1, 2].map((i) => <div key={i} className="h-72 animate-pulse rounded-2xl bg-slate-100" />)}</div></div>;
  if (error || !data) return <div role="alert" className="card border-red-400/50 text-sm text-red-600">{error || 'Could not load registration progress.'}</div>;

  const st = stepStates(data); const nClasses = data.classes.length;
  const sections = new Set(data.classes.map((c) => c.name)).size;
  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center gap-4">
        {logo ? <img src={logo} alt="" className="h-16 w-16 rounded-2xl border border-gold/50 bg-[rgb(var(--field))] object-cover" /> : <span className="grid h-16 w-16 place-items-center rounded-2xl border border-gold/50 bg-[rgb(var(--field))] text-gold"><Building2 className="h-8 w-8" /></span>}
        <div className="min-w-0"><p className="text-xs font-bold uppercase tracking-[.18em] text-gold-deep">School registration</p>
          <h1 className="font-display text-2xl font-bold text-navy sm:text-3xl">{data.school.name}</h1>
          <p className="text-sm text-slate-600">Complete the three steps below to get your school ready.</p></div>
      </header>

      <section className="card"><StepThread percent={st.percent} steps={[
        { label: 'Register School', hint: 'School profile', state: st.school }, { label: 'Register Class', hint: `${nClasses} registered`, state: st.klass }, { label: 'Register Students', hint: `${data.students_total} registered`, state: st.students }]} />
        {st.done === 3 && <p className="mt-4 text-center text-sm font-semibold text-gold-deep">All three steps are complete. You can keep adding classes and students at any time.</p>}</section>

      <div className="grid gap-5 md:grid-cols-3">
        <RegCard n={1} state={st.school} icon={Building2} title="Register Your School" text="Your school profile, logo, principal and login details are saved." href="/dashboard/settings" cta="View school profile" lockedNote=""
          stat={<><b className="text-ivory">{data.school.name}</b><br /><span className="text-xs">Code {data.school.school_code}{data.school.username ? ` · @${data.school.username}` : ''}</span></>} />
        <RegCard n={2} state={st.klass} icon={Layers} title="Register Your Class" text="Create classes and sections with a class teacher, academic year and capacity." href="/dashboard/registration/class" cta={nClasses ? 'Add more classes' : 'Register Your Class'} lockedNote="Register your school first."
          stat={nClasses ? <><b className="text-ivory">{nClasses}</b> section{nClasses === 1 ? '' : 's'} in <b className="text-ivory">{sections}</b> class{sections === 1 ? '' : 'es'}</> : 'No classes registered yet'} />
        <RegCard n={3} state={st.students} icon={UserPlus} title="Register Your Students" text="Choose school, class and section, then add each student with parent details." href="/dashboard/registration/students" cta={data.students_total ? 'Register more students' : 'Register Your Students'} lockedNote="Register at least one class first."
          stat={data.students_total ? <><b className="text-ivory">{data.students_total}</b> student{data.students_total === 1 ? '' : 's'} registered</> : 'No students registered yet'} />
      </div>

      {nClasses > 0 && (
        <section className="card" aria-labelledby="cls-h">
          <h2 id="cls-h" className="font-display text-xl font-bold text-navy">Your classes</h2>
          <div className="mt-3 overflow-x-auto"><table className="w-full min-w-[560px] text-left text-sm">
            <thead><tr className="text-xs uppercase tracking-wide text-gold-deep"><th className="th">Class</th><th className="th">Class teacher</th><th className="th">Year</th><th className="th">Students / capacity</th></tr></thead>
            <tbody>{data.classes.map((c) => (
              <tr key={c.id} className="tr"><td className="td font-semibold text-ivory"><Link className="hover:text-gold" href={`/dashboard/class/${c.id}`}>{classLabel(c)}</Link></td><td className="td">{c.class_teacher_name || '—'}</td><td className="td">{c.academic_year || '—'}</td><td className="td"><SeatBar used={c.students} capacity={c.capacity} /></td></tr>))}</tbody>
          </table></div>
        </section>
      )}
    </div>
  );
}
'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ArrowRight, Building2, CheckCircle2, Layers, Lock, UserPlus } from 'lucide-react';
import { useApp } from '@/components/AppContext';
import { StepThread, SeatBar } from '@/components/registration/ui';
import { useOverview, signedUrl } from '@/lib/useOverview';
import { classLabel, stepStates, type StepState } from '@/lib/registration';
import { ADMIN } from '@/lib/modules';

function RegCard({ n, state, icon: Icon, title, text, stat, href, cta, lockedNote }: { n: number; state: StepState; icon: any; title: string; text: string; stat: React.ReactNode; href: string; cta: string; lockedNote: string }) {
  const locked = state === 'locked';
  return (
    <article className={`reg-card card flex flex-col ${locked ? 'reg-locked' : ''} ${state === 'current' ? 'reg-current' : ''}`} style={{ animationDelay: `${n * 90}ms` }} aria-labelledby={`reg-h-${n}`}>
      <div className="flex items-start justify-between">
        <span className={`reg-medal ${state}`}><Icon className="h-8 w-8" strokeWidth={1.8} /></span>
        <span className={`rounded-full border px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide ${state === 'done' ? 'border-gold/60 bg-gold/15 text-gold-deep' : state === 'current' ? 'border-royal/60 bg-royal/20 text-royal' : 'border-mint-200 text-slate-500'}`}>
          {state === 'done' ? <span className="inline-flex items-center gap-1"><CheckCircle2 className="h-3.5 w-3.5" />Completed</span> : state === 'current' ? 'Next step' : <span className="inline-flex items-center gap-1"><Lock className="h-3 w-3" />Locked</span>}
        </span>
      </div>
      <p className="mt-5 text-xs font-bold uppercase tracking-[.16em] text-slate-500">Step {n}</p>
      <h2 id={`reg-h-${n}`} className="font-display text-2xl font-bold text-navy">{title}</h2>
      <p className="mt-2 text-sm text-slate-600">{text}</p>
      <div className="mt-4 rounded-xl border border-mint-200/70 bg-[rgb(var(--field))] px-3 py-2.5 text-sm text-slate-700">{stat}</div>
      <div className="mt-auto pt-5">
        {locked ? <><button className="btn btn-ghost w-full opacity-60" disabled aria-describedby={`reg-n-${n}`}>{cta}</button><p id={`reg-n-${n}`} className="mt-2 text-center text-xs text-slate-500">{lockedNote}</p></>
          : <Link href={href} className={`btn w-full ${state === 'current' ? 'btn-primary' : 'btn-ghost'}`}>{cta}<ArrowRight className="h-4 w-4" /></Link>}
      </div>
    </article>
  );
}

export default function RegistrationHub() {
  const { profile } = useApp();
  const { data, error, loading } = useOverview();
  const [logo, setLogo] = useState('');
  useEffect(() => { signedUrl(data?.school.logo_path).then(setLogo); }, [data?.school.logo_path]);
  if (profile && !ADMIN.includes(profile.role)) return <div className="card">Only the School Owner, Administrator or Principal can use school registration.</div>;
  if (loading) return <div className="space-y-4" aria-busy="true"><div className="h-28 animate-pulse rounded-2xl bg-slate-100" /><div className="grid gap-4 md:grid-cols-3">{[0, 1, 2].map((i) => <div key={i} className="h-72 animate-pulse rounded-2xl bg-slate-100" />)}</div></div>;
  if (error || !data) return <div role="alert" className="card border-red-400/50 text-sm text-red-600">{error || 'Could not load registration progress.'}</div>;

  const st = stepStates(data); const nClasses = data.classes.length;
  const sections = new Set(data.classes.map((c) => c.name)).size;
  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center gap-4">
        {logo ? <img src={logo} alt="" className="h-16 w-16 rounded-2xl border border-gold/50 bg-[rgb(var(--field))] object-cover" /> : <span className="grid h-16 w-16 place-items-center rounded-2xl border border-gold/50 bg-[rgb(var(--field))] text-gold"><Building2 className="h-8 w-8" /></span>}
        <div className="min-w-0"><p className="text-xs font-bold uppercase tracking-[.18em] text-gold-deep">School registration</p>
          <h1 className="font-display text-2xl font-bold text-navy sm:text-3xl">{data.school.name}</h1>
          <p className="text-sm text-slate-600">Complete the three steps below to get your school ready.</p></div>
      </header>

      <section className="card"><StepThread percent={st.percent} steps={[
        { label: 'Register School', hint: 'School profile', state: st.school }, { label: 'Register Class', hint: `${nClasses} registered`, state: st.klass }, { label: 'Register Students', hint: `${data.students_total} registered`, state: st.students }]} />
        {st.done === 3 && <p className="mt-4 text-center text-sm font-semibold text-gold-deep">All three steps are complete. You can keep adding classes and students at any time.</p>}</section>

      <div className="grid gap-5 md:grid-cols-3">
        <RegCard n={1} state={st.school} icon={Building2} title="Register Your School" text="Your school profile, logo, principal and login details are saved." href="/dashboard/settings" cta="View school profile" lockedNote=""
          stat={<><b className="text-ivory">{data.school.name}</b><br /><span className="text-xs">Code {data.school.school_code}{data.school.username ? ` · @${data.school.username}` : ''}</span></>} />
        <RegCard n={2} state={st.klass} icon={Layers} title="Register Your Class" text="Create classes and sections with a class teacher, academic year and capacity." href="/dashboard/registration/class" cta={nClasses ? 'Add more classes' : 'Register Your Class'} lockedNote="Register your school first."
          stat={nClasses ? <><b className="text-ivory">{nClasses}</b> section{nClasses === 1 ? '' : 's'} in <b className="text-ivory">{sections}</b> class{sections === 1 ? '' : 'es'}</> : 'No classes registered yet'} />
        <RegCard n={3} state={st.students} icon={UserPlus} title="Register Your Students" text="Choose school, class and section, then add each student with parent details." href="/dashboard/registration/students" cta={data.students_total ? 'Register more students' : 'Register Your Students'} lockedNote="Register at least one class first."
          stat={data.students_total ? <><b className="text-ivory">{data.students_total}</b> student{data.students_total === 1 ? '' : 's'} registered</> : 'No students registered yet'} />
      </div>

      {nClasses > 0 && (
        <section className="card" aria-labelledby="cls-h">
          <h2 id="cls-h" className="font-display text-xl font-bold text-navy">Your classes</h2>
          <div className="mt-3 overflow-x-auto"><table className="w-full min-w-[560px] text-left text-sm">
            <thead><tr className="text-xs uppercase tracking-wide text-gold-deep"><th className="th">Class</th><th className="th">Class teacher</th><th className="th">Year</th><th className="th">Students / capacity</th></tr></thead>
            <tbody>{data.classes.map((c) => (
              <tr key={c.id} className="tr"><td className="td font-semibold text-ivory"><Link className="hover:text-gold" href={`/dashboard/class/${c.id}`}>{classLabel(c)}</Link></td><td className="td">{c.class_teacher_name || '—'}</td><td className="td">{c.academic_year || '—'}</td><td className="td"><SeatBar used={c.students} capacity={c.capacity} /></td></tr>))}</tbody>
          </table></div>
        </section>
      )}
    </div>
  );
}
'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ArrowRight, Building2, CheckCircle2, Layers, Lock, UserPlus } from 'lucide-react';
import { useApp } from '@/components/AppContext';
import { StepThread, SeatBar } from '@/components/registration/ui';
import { useOverview, signedUrl } from '@/lib/useOverview';
import { classLabel, stepStates, type StepState } from '@/lib/registration';
import { ADMIN } from '@/lib/modules';

function RegCard({ n, state, icon: Icon, title, text, stat, href, cta, lockedNote }: { n: number; state: StepState; icon: any; title: string; text: string; stat: React.ReactNode; href: string; cta: string; lockedNote: string }) {
  const locked = state === 'locked';
  return (
    <article className={`reg-card card flex flex-col ${locked ? 'reg-locked' : ''} ${state === 'current' ? 'reg-current' : ''}`} style={{ animationDelay: `${n * 90}ms` }} aria-labelledby={`reg-h-${n}`}>
      <div className="flex items-start justify-between">
        <span className={`reg-medal ${state}`}><Icon className="h-8 w-8" strokeWidth={1.8} /></span>
        <span className={`rounded-full border px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide ${state === 'done' ? 'border-gold/60 bg-gold/15 text-gold-deep' : state === 'current' ? 'border-royal/60 bg-royal/20 text-royal' : 'border-mint-200 text-slate-500'}`}>
          {state === 'done' ? <span className="inline-flex items-center gap-1"><CheckCircle2 className="h-3.5 w-3.5" />Completed</span> : state === 'current' ? 'Next step' : <span className="inline-flex items-center gap-1"><Lock className="h-3 w-3" />Locked</span>}
        </span>
      </div>
      <p className="mt-5 text-xs font-bold uppercase tracking-[.16em] text-slate-500">Step {n}</p>
      <h2 id={`reg-h-${n}`} className="font-display text-2xl font-bold text-navy">{title}</h2>
      <p className="mt-2 text-sm text-slate-600">{text}</p>
      <div className="mt-4 rounded-xl border border-mint-200/70 bg-[rgb(var(--field))] px-3 py-2.5 text-sm text-slate-700">{stat}</div>
      <div className="mt-auto pt-5">
        {locked ? <><button className="btn btn-ghost w-full opacity-60" disabled aria-describedby={`reg-n-${n}`}>{cta}</button><p id={`reg-n-${n}`} className="mt-2 text-center text-xs text-slate-500">{lockedNote}</p></>
          : <Link href={href} className={`btn w-full ${state === 'current' ? 'btn-primary' : 'btn-ghost'}`}>{cta}<ArrowRight className="h-4 w-4" /></Link>}
      </div>
    </article>
  );
}

export default function RegistrationHub() {
  const { profile } = useApp();
  const { data, error, loading } = useOverview();
  const [logo, setLogo] = useState('');
  useEffect(() => { signedUrl(data?.school.logo_path).then(setLogo); }, [data?.school.logo_path]);
  if (profile && !ADMIN.includes(profile.role)) return <div className="card">Only the School Owner, Administrator or Principal can use school registration.</div>;
  if (loading) return <div className="space-y-4" aria-busy="true"><div className="h-28 animate-pulse rounded-2xl bg-slate-100" /><div className="grid gap-4 md:grid-cols-3">{[0, 1, 2].map((i) => <div key={i} className="h-72 animate-pulse rounded-2xl bg-slate-100" />)}</div></div>;
  if (error || !data) return <div role="alert" className="card border-red-400/50 text-sm text-red-600">{error || 'Could not load registration progress.'}</div>;

  const st = stepStates(data); const nClasses = data.classes.length;
  const sections = new Set(data.classes.map((c) => c.name)).size;
  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center gap-4">
        {logo ? <img src={logo} alt="" className="h-16 w-16 rounded-2xl border border-gold/50 bg-[rgb(var(--field))] object-cover" /> : <span className="grid h-16 w-16 place-items-center rounded-2xl border border-gold/50 bg-[rgb(var(--field))] text-gold"><Building2 className="h-8 w-8" /></span>}
        <div className="min-w-0"><p className="text-xs font-bold uppercase tracking-[.18em] text-gold-deep">School registration</p>
          <h1 className="font-display text-2xl font-bold text-navy sm:text-3xl">{data.school.name}</h1>
          <p className="text-sm text-slate-600">Complete the three steps below to get your school ready.</p></div>
      </header>

      <section className="card"><StepThread percent={st.percent} steps={[
        { label: 'Register School', hint: 'School profile', state: st.school }, { label: 'Register Class', hint: `${nClasses} registered`, state: st.klass }, { label: 'Register Students', hint: `${data.students_total} registered`, state: st.students }]} />
        {st.done === 3 && <p className="mt-4 text-center text-sm font-semibold text-gold-deep">All three steps are complete. You can keep adding classes and students at any time.</p>}</section>

      <div className="grid gap-5 md:grid-cols-3">
        <RegCard n={1} state={st.school} icon={Building2} title="Register Your School" text="Your school profile, logo, principal and login details are saved." href="/dashboard/settings" cta="View school profile" lockedNote=""
          stat={<><b className="text-ivory">{data.school.name}</b><br /><span className="text-xs">Code {data.school.school_code}{data.school.username ? ` · @${data.school.username}` : ''}</span></>} />
        <RegCard n={2} state={st.klass} icon={Layers} title="Register Your Class" text="Create classes and sections with a class teacher, academic year and capacity." href="/dashboard/registration/class" cta={nClasses ? 'Add more classes' : 'Register Your Class'} lockedNote="Register your school first."
          stat={nClasses ? <><b className="text-ivory">{nClasses}</b> section{nClasses === 1 ? '' : 's'} in <b className="text-ivory">{sections}</b> class{sections === 1 ? '' : 'es'}</> : 'No classes registered yet'} />
        <RegCard n={3} state={st.students} icon={UserPlus} title="Register Your Students" text="Choose school, class and section, then add each student with parent details." href="/dashboard/registration/students" cta={data.students_total ? 'Register more students' : 'Register Your Students'} lockedNote="Register at least one class first."
          stat={data.students_total ? <><b className="text-ivory">{data.students_total}</b> student{data.students_total === 1 ? '' : 's'} registered</> : 'No students registered yet'} />
      </div>

      {nClasses > 0 && (
        <section className="card" aria-labelledby="cls-h">
          <h2 id="cls-h" className="font-display text-xl font-bold text-navy">Your classes</h2>
          <div className="mt-3 overflow-x-auto"><table className="w-full min-w-[560px] text-left text-sm">
            <thead><tr className="text-xs uppercase tracking-wide text-gold-deep"><th className="th">Class</th><th className="th">Class teacher</th><th className="th">Year</th><th className="th">Students / capacity</th></tr></thead>
            <tbody>{data.classes.map((c) => (
              <tr key={c.id} className="tr"><td className="td font-semibold text-ivory"><Link className="hover:text-gold" href={`/dashboard/class/${c.id}`}>{classLabel(c)}</Link></td><td className="td">{c.class_teacher_name || '—'}</td><td className="td">{c.academic_year || '—'}</td><td className="td"><SeatBar used={c.students} capacity={c.capacity} /></td></tr>))}</tbody>
          </table></div>
        </section>
      )}
    </div>
  );
}
'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ArrowRight, Building2, CheckCircle2, Layers, Lock, UserPlus } from 'lucide-react';
import { useApp } from '@/components/AppContext';
import { StepThread, SeatBar } from '@/components/registration/ui';
import { useOverview, signedUrl } from '@/lib/useOverview';
import { classLabel, stepStates, type StepState } from '@/lib/registration';
import { ADMIN } from '@/lib/modules';

function RegCard({ n, state, icon: Icon, title, text, stat, href, cta, lockedNote }: { n: number; state: StepState; icon: any; title: string; text: string; stat: React.ReactNode; href: string; cta: string; lockedNote: string }) {
  const locked = state === 'locked';
  return (
    <article className={`reg-card card flex flex-col ${locked ? 'reg-locked' : ''} ${state === 'current' ? 'reg-current' : ''}`} style={{ animationDelay: `${n * 90}ms` }} aria-labelledby={`reg-h-${n}`}>
      <div className="flex items-start justify-between">
        <span className={`reg-medal ${state}`}><Icon className="h-8 w-8" strokeWidth={1.8} /></span>
        <span className={`rounded-full border px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide ${state === 'done' ? 'border-gold/60 bg-gold/15 text-gold-deep' : state === 'current' ? 'border-royal/60 bg-royal/20 text-royal' : 'border-mint-200 text-slate-500'}`}>
          {state === 'done' ? <span className="inline-flex items-center gap-1"><CheckCircle2 className="h-3.5 w-3.5" />Completed</span> : state === 'current' ? 'Next step' : <span className="inline-flex items-center gap-1"><Lock className="h-3 w-3" />Locked</span>}
        </span>
      </div>
      <p className="mt-5 text-xs font-bold uppercase tracking-[.16em] text-slate-500">Step {n}</p>
      <h2 id={`reg-h-${n}`} className="font-display text-2xl font-bold text-navy">{title}</h2>
      <p className="mt-2 text-sm text-slate-600">{text}</p>
      <div className="mt-4 rounded-xl border border-mint-200/70 bg-[rgb(var(--field))] px-3 py-2.5 text-sm text-slate-700">{stat}</div>
      <div className="mt-auto pt-5">
        {locked ? <><button className="btn btn-ghost w-full opacity-60" disabled aria-describedby={`reg-n-${n}`}>{cta}</button><p id={`reg-n-${n}`} className="mt-2 text-center text-xs text-slate-500">{lockedNote}</p></>
          : <Link href={href} className={`btn w-full ${state === 'current' ? 'btn-primary' : 'btn-ghost'}`}>{cta}<ArrowRight className="h-4 w-4" /></Link>}
      </div>
    </article>
  );
}

export default function RegistrationHub() {
  const { profile } = useApp();
  const { data, error, loading } = useOverview();
  const [logo, setLogo] = useState('');
  useEffect(() => { signedUrl(data?.school.logo_path).then(setLogo); }, [data?.school.logo_path]);
  if (profile && !ADMIN.includes(profile.role)) return <div className="card">Only the School Owner, Administrator or Principal can use school registration.</div>;
  if (loading) return <div className="space-y-4" aria-busy="true"><div className="h-28 animate-pulse rounded-2xl bg-slate-100" /><div className="grid gap-4 md:grid-cols-3">{[0, 1, 2].map((i) => <div key={i} className="h-72 animate-pulse rounded-2xl bg-slate-100" />)}</div></div>;
  if (error || !data) return <div role="alert" className="card border-red-400/50 text-sm text-red-600">{error || 'Could not load registration progress.'}</div>;

  const st = stepStates(data); const nClasses = data.classes.length;
  const sections = new Set(data.classes.map((c) => c.name)).size;
  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center gap-4">
        {logo ? <img src={logo} alt="" className="h-16 w-16 rounded-2xl border border-gold/50 bg-[rgb(var(--field))] object-cover" /> : <span className="grid h-16 w-16 place-items-center rounded-2xl border border-gold/50 bg-[rgb(var(--field))] text-gold"><Building2 className="h-8 w-8" /></span>}
        <div className="min-w-0"><p className="text-xs font-bold uppercase tracking-[.18em] text-gold-deep">School registration</p>
          <h1 className="font-display text-2xl font-bold text-navy sm:text-3xl">{data.school.name}</h1>
          <p className="text-sm text-slate-600">Complete the three steps below to get your school ready.</p></div>
      </header>

      <section className="card"><StepThread percent={st.percent} steps={[
        { label: 'Register School', hint: 'School profile', state: st.school }, { label: 'Register Class', hint: `${nClasses} registered`, state: st.klass }, { label: 'Register Students', hint: `${data.students_total} registered`, state: st.students }]} />
        {st.done === 3 && <p className="mt-4 text-center text-sm font-semibold text-gold-deep">All three steps are complete. You can keep adding classes and students at any time.</p>}</section>

      <div className="grid gap-5 md:grid-cols-3">
        <RegCard n={1} state={st.school} icon={Building2} title="Register Your School" text="Your school profile, logo, principal and login details are saved." href="/dashboard/settings" cta="View school profile" lockedNote=""
          stat={<><b className="text-ivory">{data.school.name}</b><br /><span className="text-xs">Code {data.school.school_code}{data.school.username ? ` · @${data.school.username}` : ''}</span></>} />
        <RegCard n={2} state={st.klass} icon={Layers} title="Register Your Class" text="Create classes and sections with a class teacher, academic year and capacity." href="/dashboard/registration/class" cta={nClasses ? 'Add more classes' : 'Register Your Class'} lockedNote="Register your school first."
          stat={nClasses ? <><b className="text-ivory">{nClasses}</b> section{nClasses === 1 ? '' : 's'} in <b className="text-ivory">{sections}</b> class{sections === 1 ? '' : 'es'}</> : 'No classes registered yet'} />
        <RegCard n={3} state={st.students} icon={UserPlus} title="Register Your Students" text="Choose school, class and section, then add each student with parent details." href="/dashboard/registration/students" cta={data.students_total ? 'Register more students' : 'Register Your Students'} lockedNote="Register at least one class first."
          stat={data.students_total ? <><b className="text-ivory">{data.students_total}</b> student{data.students_total === 1 ? '' : 's'} registered</> : 'No students registered yet'} />
      </div>

      {nClasses > 0 && (
        <section className="card" aria-labelledby="cls-h">
          <h2 id="cls-h" className="font-display text-xl font-bold text-navy">Your classes</h2>
          <div className="mt-3 overflow-x-auto"><table className="w-full min-w-[560px] text-left text-sm">
            <thead><tr className="text-xs uppercase tracking-wide text-gold-deep"><th className="th">Class</th><th className="th">Class teacher</th><th className="th">Year</th><th className="th">Students / capacity</th></tr></thead>
            <tbody>{data.classes.map((c) => (
              <tr key={c.id} className="tr"><td className="td font-semibold text-ivory"><Link className="hover:text-gold" href={`/dashboard/class/${c.id}`}>{classLabel(c)}</Link></td><td className="td">{c.class_teacher_name || '—'}</td><td className="td">{c.academic_year || '—'}</td><td className="td"><SeatBar used={c.students} capacity={c.capacity} /></td></tr>))}</tbody>
          </table></div>
        </section>
      )}
    </div>
  );
}
'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ArrowRight, Building2, CheckCircle2, Layers, Lock, UserPlus } from 'lucide-react';
import { useApp } from '@/components/AppContext';
import { StepThread, SeatBar } from '@/components/registration/ui';
import { useOverview, signedUrl } from '@/lib/useOverview';
import { classLabel, stepStates, type StepState } from '@/lib/registration';
import { ADMIN } from '@/lib/modules';

function RegCard({ n, state, icon: Icon, title, text, stat, href, cta, lockedNote }: { n: number; state: StepState; icon: any; title: string; text: string; stat: React.ReactNode; href: string; cta: string; lockedNote: string }) {
  const locked = state === 'locked';
  return (
    <article className={`reg-card card flex flex-col ${locked ? 'reg-locked' : ''} ${state === 'current' ? 'reg-current' : ''}`} style={{ animationDelay: `${n * 90}ms` }} aria-labelledby={`reg-h-${n}`}>
      <div className="flex items-start justify-between">
        <span className={`reg-medal ${state}`}><Icon className="h-8 w-8" strokeWidth={1.8} /></span>
        <span className={`rounded-full border px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide ${state === 'done' ? 'border-gold/60 bg-gold/15 text-gold-deep' : state === 'current' ? 'border-royal/60 bg-royal/20 text-royal' : 'border-mint-200 text-slate-500'}`}>
          {state === 'done' ? <span className="inline-flex items-center gap-1"><CheckCircle2 className="h-3.5 w-3.5" />Completed</span> : state === 'current' ? 'Next step' : <span className="inline-flex items-center gap-1"><Lock className="h-3 w-3" />Locked</span>}
        </span>
      </div>
      <p className="mt-5 text-xs font-bold uppercase tracking-[.16em] text-slate-500">Step {n}</p>
      <h2 id={`reg-h-${n}`} className="font-display text-2xl font-bold text-navy">{title}</h2>
      <p className="mt-2 text-sm text-slate-600">{text}</p>
      <div className="mt-4 rounded-xl border border-mint-200/70 bg-[rgb(var(--field))] px-3 py-2.5 text-sm text-slate-700">{stat}</div>
      <div className="mt-auto pt-5">
        {locked ? <><button className="btn btn-ghost w-full opacity-60" disabled aria-describedby={`reg-n-${n}`}>{cta}</button><p id={`reg-n-${n}`} className="mt-2 text-center text-xs text-slate-500">{lockedNote}</p></>
          : <Link href={href} className={`btn w-full ${state === 'current' ? 'btn-primary' : 'btn-ghost'}`}>{cta}<ArrowRight className="h-4 w-4" /></Link>}
      </div>
    </article>
  );
}

export default function RegistrationHub() {
  const { profile } = useApp();
  const { data, error, loading } = useOverview();
  const [logo, setLogo] = useState('');
  useEffect(() => { signedUrl(data?.school.logo_path).then(setLogo); }, [data?.school.logo_path]);
  if (profile && !ADMIN.includes(profile.role)) return <div className="card">Only the School Owner, Administrator or Principal can use school registration.</div>;
  if (loading) return <div className="space-y-4" aria-busy="true"><div className="h-28 animate-pulse rounded-2xl bg-slate-100" /><div className="grid gap-4 md:grid-cols-3">{[0, 1, 2].map((i) => <div key={i} className="h-72 animate-pulse rounded-2xl bg-slate-100" />)}</div></div>;
  if (error || !data) return <div role="alert" className="card border-red-400/50 text-sm text-red-600">{error || 'Could not load registration progress.'}</div>;

  const st = stepStates(data); const nClasses = data.classes.length;
  const sections = new Set(data.classes.map((c) => c.name)).size;
  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center gap-4">
        {logo ? <img src={logo} alt="" className="h-16 w-16 rounded-2xl border border-gold/50 bg-[rgb(var(--field))] object-cover" /> : <span className="grid h-16 w-16 place-items-center rounded-2xl border border-gold/50 bg-[rgb(var(--field))] text-gold"><Building2 className="h-8 w-8" /></span>}
        <div className="min-w-0"><p className="text-xs font-bold uppercase tracking-[.18em] text-gold-deep">School registration</p>
          <h1 className="font-display text-2xl font-bold text-navy sm:text-3xl">{data.school.name}</h1>
          <p className="text-sm text-slate-600">Complete the three steps below to get your school ready.</p></div>
      </header>

      <section className="card"><StepThread percent={st.percent} steps={[
        { label: 'Register School', hint: 'School profile', state: st.school }, { label: 'Register Class', hint: `${nClasses} registered`, state: st.klass }, { label: 'Register Students', hint: `${data.students_total} registered`, state: st.students }]} />
        {st.done === 3 && <p className="mt-4 text-center text-sm font-semibold text-gold-deep">All three steps are complete. You can keep adding classes and students at any time.</p>}</section>

      <div className="grid gap-5 md:grid-cols-3">
        <RegCard n={1} state={st.school} icon={Building2} title="Register Your School" text="Your school profile, logo, principal and login details are saved." href="/dashboard/settings" cta="View school profile" lockedNote=""
          stat={<><b className="text-ivory">{data.school.name}</b><br /><span className="text-xs">Code {data.school.school_code}{data.school.username ? ` · @${data.school.username}` : ''}</span></>} />
        <RegCard n={2} state={st.klass} icon={Layers} title="Register Your Class" text="Create classes and sections with a class teacher, academic year and capacity." href="/dashboard/registration/class" cta={nClasses ? 'Add more classes' : 'Register Your Class'} lockedNote="Register your school first."
          stat={nClasses ? <><b className="text-ivory">{nClasses}</b> section{nClasses === 1 ? '' : 's'} in <b className="text-ivory">{sections}</b> class{sections === 1 ? '' : 'es'}</> : 'No classes registered yet'} />
        <RegCard n={3} state={st.students} icon={UserPlus} title="Register Your Students" text="Choose school, class and section, then add each student with parent details." href="/dashboard/registration/students" cta={data.students_total ? 'Register more students' : 'Register Your Students'} lockedNote="Register at least one class first."
          stat={data.students_total ? <><b className="text-ivory">{data.students_total}</b> student{data.students_total === 1 ? '' : 's'} registered</> : 'No students registered yet'} />
      </div>

      {nClasses > 0 && (
        <section className="card" aria-labelledby="cls-h">
          <h2 id="cls-h" className="font-display text-xl font-bold text-navy">Your classes</h2>
          <div className="mt-3 overflow-x-auto"><table className="w-full min-w-[560px] text-left text-sm">
            <thead><tr className="text-xs uppercase tracking-wide text-gold-deep"><th className="th">Class</th><th className="th">Class teacher</th><th className="th">Year</th><th className="th">Students / capacity</th></tr></thead>
            <tbody>{data.classes.map((c) => (
              <tr key={c.id} className="tr"><td className="td font-semibold text-ivory"><Link className="hover:text-gold" href={`/dashboard/class/${c.id}`}>{classLabel(c)}</Link></td><td className="td">{c.class_teacher_name || '—'}</td><td className="td">{c.academic_year || '—'}</td><td className="td"><SeatBar used={c.students} capacity={c.capacity} /></td></tr>))}</tbody>
          </table></div>
        </section>
      )}
    </div>
  );
}
'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ArrowRight, Building2, CheckCircle2, Layers, Lock, UserPlus } from 'lucide-react';
import { useApp } from '@/components/AppContext';
import { StepThread, SeatBar } from '@/components/registration/ui';
import { useOverview, signedUrl } from '@/lib/useOverview';
import { classLabel, stepStates, type StepState } from '@/lib/registration';
import { ADMIN } from '@/lib/modules';

function RegCard({ n, state, icon: Icon, title, text, stat, href, cta, lockedNote }: { n: number; state: StepState; icon: any; title: string; text: string; stat: React.ReactNode; href: string; cta: string; lockedNote: string }) {
  const locked = state === 'locked';
  return (
    <article className={`reg-card card flex flex-col ${locked ? 'reg-locked' : ''} ${state === 'current' ? 'reg-current' : ''}`} style={{ animationDelay: `${n * 90}ms` }} aria-labelledby={`reg-h-${n}`}>
      <div className="flex items-start justify-between">
        <span className={`reg-medal ${state}`}><Icon className="h-8 w-8" strokeWidth={1.8} /></span>
        <span className={`rounded-full border px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide ${state === 'done' ? 'border-gold/60 bg-gold/15 text-gold-deep' : state === 'current' ? 'border-royal/60 bg-royal/20 text-royal' : 'border-mint-200 text-slate-500'}`}>
          {state === 'done' ? <span className="inline-flex items-center gap-1"><CheckCircle2 className="h-3.5 w-3.5" />Completed</span> : state === 'current' ? 'Next step' : <span className="inline-flex items-center gap-1"><Lock className="h-3 w-3" />Locked</span>}
        </span>
      </div>
      <p className="mt-5 text-xs font-bold uppercase tracking-[.16em] text-slate-500">Step {n}</p>
      <h2 id={`reg-h-${n}`} className="font-display text-2xl font-bold text-navy">{title}</h2>
      <p className="mt-2 text-sm text-slate-600">{text}</p>
      <div className="mt-4 rounded-xl border border-mint-200/70 bg-[rgb(var(--field))] px-3 py-2.5 text-sm text-slate-700">{stat}</div>
      <div className="mt-auto pt-5">
        {locked ? <><button className="btn btn-ghost w-full opacity-60" disabled aria-describedby={`reg-n-${n}`}>{cta}</button><p id={`reg-n-${n}`} className="mt-2 text-center text-xs text-slate-500">{lockedNote}</p></>
          : <Link href={href} className={`btn w-full ${state === 'current' ? 'btn-primary' : 'btn-ghost'}`}>{cta}<ArrowRight className="h-4 w-4" /></Link>}
      </div>
    </article>
  );
}

export default function RegistrationHub() {
  const { profile } = useApp();
  const { data, error, loading } = useOverview();
  const [logo, setLogo] = useState('');
  useEffect(() => { signedUrl(data?.school.logo_path).then(setLogo); }, [data?.school.logo_path]);
  if (profile && !ADMIN.includes(profile.role)) return <div className="card">Only the School Owner, Administrator or Principal can use school registration.</div>;
  if (loading) return <div className="space-y-4" aria-busy="true"><div className="h-28 animate-pulse rounded-2xl bg-slate-100" /><div className="grid gap-4 md:grid-cols-3">{[0, 1, 2].map((i) => <div key={i} className="h-72 animate-pulse rounded-2xl bg-slate-100" />)}</div></div>;
  if (error || !data) return <div role="alert" className="card border-red-400/50 text-sm text-red-600">{error || 'Could not load registration progress.'}</div>;

  const st = stepStates(data); const nClasses = data.classes.length;
  const sections = new Set(data.classes.map((c) => c.name)).size;
  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center gap-4">
        {logo ? <img src={logo} alt="" className="h-16 w-16 rounded-2xl border border-gold/50 bg-[rgb(var(--field))] object-cover" /> : <span className="grid h-16 w-16 place-items-center rounded-2xl border border-gold/50 bg-[rgb(var(--field))] text-gold"><Building2 className="h-8 w-8" /></span>}
        <div className="min-w-0"><p className="text-xs font-bold uppercase tracking-[.18em] text-gold-deep">School registration</p>
          <h1 className="font-display text-2xl font-bold text-navy sm:text-3xl">{data.school.name}</h1>
          <p className="text-sm text-slate-600">Complete the three steps below to get your school ready.</p></div>
      </header>

      <section className="card"><StepThread percent={st.percent} steps={[
        { label: 'Register School', hint: 'School profile', state: st.school }, { label: 'Register Class', hint: `${nClasses} registered`, state: st.klass }, { label: 'Register Students', hint: `${data.students_total} registered`, state: st.students }]} />
        {st.done === 3 && <p className="mt-4 text-center text-sm font-semibold text-gold-deep">All three steps are complete. You can keep adding classes and students at any time.</p>}</section>

      <div className="grid gap-5 md:grid-cols-3">
        <RegCard n={1} state={st.school} icon={Building2} title="Register Your School" text="Your school profile, logo, principal and login details are saved." href="/dashboard/settings" cta="View school profile" lockedNote=""
          stat={<><b className="text-ivory">{data.school.name}</b><br /><span className="text-xs">Code {data.school.school_code}{data.school.username ? ` · @${data.school.username}` : ''}</span></>} />
        <RegCard n={2} state={st.klass} icon={Layers} title="Register Your Class" text="Create classes and sections with a class teacher, academic year and capacity." href="/dashboard/registration/class" cta={nClasses ? 'Add more classes' : 'Register Your Class'} lockedNote="Register your school first."
          stat={nClasses ? <><b className="text-ivory">{nClasses}</b> section{nClasses === 1 ? '' : 's'} in <b className="text-ivory">{sections}</b> class{sections === 1 ? '' : 'es'}</> : 'No classes registered yet'} />
        <RegCard n={3} state={st.students} icon={UserPlus} title="Register Your Students" text="Choose school, class and section, then add each student with parent details." href="/dashboard/registration/students" cta={data.students_total ? 'Register more students' : 'Register Your Students'} lockedNote="Register at least one class first."
          stat={data.students_total ? <><b className="text-ivory">{data.students_total}</b> student{data.students_total === 1 ? '' : 's'} registered</> : 'No students registered yet'} />
      </div>

      {nClasses > 0 && (
        <section className="card" aria-labelledby="cls-h">
          <h2 id="cls-h" className="font-display text-xl font-bold text-navy">Your classes</h2>
          <div className="mt-3 overflow-x-auto"><table className="w-full min-w-[560px] text-left text-sm">
            <thead><tr className="text-xs uppercase tracking-wide text-gold-deep"><th className="th">Class</th><th className="th">Class teacher</th><th className="th">Year</th><th className="th">Students / capacity</th></tr></thead>
            <tbody>{data.classes.map((c) => (
              <tr key={c.id} className="tr"><td className="td font-semibold text-ivory"><Link className="hover:text-gold" href={`/dashboard/class/${c.id}`}>{classLabel(c)}</Link></td><td className="td">{c.class_teacher_name || '—'}</td><td className="td">{c.academic_year || '—'}</td><td className="td"><SeatBar used={c.students} capacity={c.capacity} /></td></tr>))}</tbody>
          </table></div>
        </section>
      )}
    </div>
  );
}
