'use client';
import { secureSignOut } from '@/lib/session';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Bot, Check, ChevronDown, Lock, Mail, MapPin, Phone, ShieldCheck, Smartphone, Sparkles, BarChart3, Layers, Receipt, FileSpreadsheet, GraduationCap, Languages, Fingerprint } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useSession } from '@/lib/useSession';
import { Feature, visibleFor } from '@/lib/features';
import { FIN } from '@/lib/modules';
import Logo from '@/components/Logo';
import SchoolLogo from '@/components/SchoolLogo';
import Counter from '@/components/Counter';
import SiteHeader from '@/components/SiteHeader';
import ClassSearch from '@/components/ClassSearch';
import { FeatureGrid } from '@/components/FeatureSystem';
import { HeroArt } from '@/components/FeatureArt';

const AI = [
  ['Office Assistant', 'Poochein: "Aaj kitne students absent hain?" – jawab sirf aap ke school ke asli data se.'],
  ['Performance Analyst', 'Kamzor subjects aur students ki nishandahi aur behtari ke mashwaray.'],
  ['Attendance Alerts', 'Baar baar absent rehne wale students ki list.'],
  ['Fee Assistant', 'Pending fees ka summary aur parents ke liye reminder draft.'],
  ['Parent Messages', 'Professional message draft; bhejne se pehle insaan ki approval.'],
  ['Voice Questions', 'Bol kar sawal poochein (browser microphone support ke saath).'],
];
const FAQ = [
  ['Kya ek school ka data doosre school ko nazar aa sakta hai?', 'Nahi. Har record par school_id hota hai aur database ki Row Level Security har query par school check karti hai. URL ya ID badalne se bhi access nahi milta.'],
  ['Kya teacher saari classes dekh sakta hai?', 'Nahi. Teacher sirf unhi classes ka data dekhta hai jo usay assign ki gayi hon.'],
  ['Kya mobile par chalta hai?', 'Haan. Website phone, tablet aur laptop par chalti hai aur app ki tarah install bhi ho sakti hai.'],
  ['Payment kaise hoti hai?', 'Online payment gateway abhi activate nahi. Plans platform admin manually activate karta hai.'],
];
const STEPS = [
  ['01', 'School register karein', 'Email verify karein. Aap ke school ko apna alag, private workspace mil jata hai.'],
  ['02', 'Classes aur students shamil karein', 'Classes banayein, students register karein, teachers ko classes assign karein.'],
  ['03', 'Roz ka kaam shuru', 'Attendance, fees, exams aur reports – sab ek hi dashboard se, class-wise.'],
];

const UNIQUE = [
  [Layers, 'Class-wise alag data', 'Har class ka apna dashboard. Class 9 ka data Class 10 mein kabhi mix nahi hota – database level par.', '#2563EB'],
  [Bot, 'AI School Assistant', 'Apne school ke asli data se sawal poochein: absent students, pending fees, kamzor subjects.', '#24498C'],
  [Receipt, 'PKR fees aur receipts', 'Discount, late fee, pending balance khud calculate. Printable fee receipts.', '#0891B2'],
  [GraduationCap, 'Pakistani board grading', 'Marks enter karte hi percentage, grade (A1–F) aur pass/fail khud nikalta hai.', '#7C5CF6'],
  [FileSpreadsheet, 'Excel, CSV aur PDF export', 'Har module aur class report Excel, CSV ya Print / Save as PDF mein.', '#2E5BA8'],
  [Fingerprint, 'Roles, 2FA aur audit logs', 'Owner, Principal, Accountant, Teacher, Parent, Student – har role ko sirf uska haq.', '#818CF8'],
  [Smartphone, 'Mobile par app ki tarah', 'Phone, tablet aur laptop par chalta hai aur app ki tarah install bhi ho sakta hai.', '#0E7490'],
  [Languages, 'Aasaan zubaan', 'Seedhi saadi Roman Urdu/English – technical logon ke baghair bhi istemal karna aasaan.', '#3730A3'],
] as const;

const fade = { hidden: { opacity: 0, y: 26 }, show: { opacity: 1, y: 0 } };

export default function Home() {
  const { ready, profile, school } = useSession();
  const role: string | null = profile?.role || null;
  const canFin = !!role && FIN.includes(role);
  const [faq, setFaq] = useState<number | null>(0);
  const [plans, setPlans] = useState<any[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});

  useEffect(() => { supabase.from('plans').select('*').eq('active', true).order('monthly_price_pkr').then(({ data }) => data && setPlans(data)); }, []);

  const list = useMemo(() => visibleFor(role), [role]);
  const showcase = useMemo(() => list.filter((f) => f.showcase), [list]);
  const more = useMemo(() => list.filter((f) => !f.showcase), [list]);

  // Asli counts (RLS ke zariye sirf aap ke school ke). Login ke baghair koi number nahi dikhaya jata.
  useEffect(() => {
    if (!profile || profile.role === 'super_admin') { setCounts({}); return; }
    let alive = true;
    (async () => {
      const tables = Array.from(new Set(['students', 'teachers', 'classes', 'results', ...list.filter((f) => f.table).map((f) => f.table as string)]));
      const res = await Promise.all(tables.map((t) => supabase.from(t).select('id', { count: 'exact', head: true }).then((r) => [t, r.count ?? 0] as [string, number])));
      if (alive) setCounts(Object.fromEntries(res));
    })();
    return () => { alive = false; };
  }, [profile, list]);

  const signOut = async () => { await secureSignOut('/'); };
  const href = (f: Feature) => (role ? f.href : `/login?next=${encodeURIComponent(f.href)}`);
  const searchAuthed = !!profile && profile.role !== 'super_admin';

  return (
    <main id="home" className="overflow-x-hidden">
      <SiteHeader profile={profile} ready={ready} onSignOut={signOut} />

      {/* ---------- Hero: poora introductory content EK hi box mein ---------- */}
      <section className="hero-bg dots relative">
        <div className="blob pointer-events-none absolute -left-24 top-10 h-72 w-72 rounded-full bg-soft/25 blur-3xl" />
        <div className="blob pointer-events-none absolute -right-16 bottom-0 h-80 w-80 rounded-full bg-gold/20 blur-3xl" style={{ animationDelay: '-6s' }} />
        <div className="relative mx-auto max-w-7xl px-4 pb-16 pt-8 sm:pt-12 lg:pb-24">
          <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7 }} className="intro-box mx-auto max-w-6xl">
            <div className="grid items-center gap-8 p-6 sm:p-10 lg:grid-cols-[1.1fr_0.9fr] lg:gap-12 lg:p-14">
              <div className="text-center lg:text-left">
                <p className="inline-flex items-center gap-2 rounded-xl border border-gold/50 bg-gold/10 px-3.5 py-1.5 text-xs font-semibold text-gold-deep"><ShieldCheck className="h-4 w-4" /> Every school&apos;s data stays completely separate and secure</p>
                {profile ? (
                  <>
                    <h1 className="intro-title font-display mt-5 text-4xl font-bold leading-[1.1] text-navy sm:text-5xl">Assalam o Alaikum, {String(profile.full_name || '').split(' ')[0]}</h1>
                    <p className="intro-text mx-auto mt-5 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg lg:mx-0">Every module of {school?.name || 'your school'} is one tap away. Choose a card below and get straight to work.</p>
                    <div className="mt-8 flex flex-wrap justify-center gap-3 lg:justify-start"><Link href="/dashboard" className="btn btn-primary px-6 py-3">Open Dashboard <ArrowRight className="h-4 w-4" /></Link><a href="#features" className="btn btn-ghost px-6 py-3">Explore modules</a></div>
                    {searchAuthed && (
                      <dl className="mt-8 grid grid-cols-2 gap-y-4 border-t border-gold/30 pt-6 sm:grid-cols-4">
                        {([['Students', counts.students], ['Teachers', counts.teachers], ['Classes', counts.classes], ['Result entries', counts.results]] as [string, number | undefined][]).map(([l, v], i) => (
                          <div key={l} className={`text-left sm:px-4 ${i ? 'sm:border-l sm:border-gold/30' : 'sm:pl-0'}`}><dd className="font-display text-2xl font-bold text-navy">{typeof v === 'number' ? <Counter value={v} /> : '—'}</dd><dt className="text-xs text-slate-500">{l}</dt></div>))}
                      </dl>
                    )}
                  </>
                ) : (
                  <>
                    <h1 className="intro-title font-display mt-5 text-4xl font-bold leading-[1.1] text-navy sm:text-5xl lg:text-6xl">Manage your school intelligently.</h1>
                    <p className="intro-text mx-auto mt-5 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg lg:mx-0">One elegant platform for registration, fees, attendance, timetable, exams, results and reports – with every class and every school kept separate.</p>
                    <div className="mt-8 flex flex-wrap justify-center gap-3 lg:justify-start"><Link href="/register" className="btn btn-primary px-6 py-3">Register Your School <ArrowRight className="h-4 w-4" /></Link><a href="#features" className="btn btn-ghost px-6 py-3">Explore Features</a></div>
                    <p className="mt-4 text-sm text-slate-500">14-day free trial. No credit card needed.</p>
                  </>
                )}
              </div>
              <div className="mx-auto w-full max-w-md lg:max-w-none"><HeroArt /></div>
            </div>
          </motion.div>

          <div className="mx-auto mt-12 max-w-3xl text-center">
            <p className="eyebrow mb-3">{profile ? (school?.name || 'Your school') : 'Find your class'}</p>
            <ClassSearch authed={searchAuthed} canFin={canFin} />
          </div>
        </div>
      </section>

      {/* ---------- Feature cards ---------- */}
      <section id="features" className="section-fade relative mx-auto max-w-7xl scroll-mt-20 px-4 py-20">
        <motion.div initial="hidden" whileInView="show" viewport={{ once: true, margin: '-60px' }} variants={fade} className="mx-auto mb-12 max-w-2xl text-center">
          <p className="eyebrow">Everything in one place</p>
          <h2 className="font-display mt-2 text-3xl font-bold text-navy sm:text-4xl">Every school task, one clear card</h2>
          <p className="mt-3 text-slate-600">{role ? 'The modules available for your role. Click any card to open the real module.' : 'Pick a module. After you sign in, that exact module opens for you.'}</p>
        </motion.div>
        <FeatureGrid showcase={showcase} more={more} hrefFor={href} counts={counts} locked={!role} />
      </section>

      {/* ---------- What makes Smart School different ---------- */}
      <section className="mint-band py-20">
        <div className="mx-auto max-w-7xl px-4">
          <div className="mx-auto max-w-2xl text-center">
            <p className="eyebrow">Why Smart School</p>
            <h2 className="mt-2 font-display text-3xl font-bold text-navy sm:text-4xl">Jo cheez ise sab se alag banati hai</h2>
            <p className="mt-3 text-slate-600">Yeh sab features project mein asli maujood hain – sirf wade nahi.</p>
          </div>
          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {UNIQUE.map(([I, t, d, c], i) => (
              <motion.div key={t} initial="hidden" whileInView="show" viewport={{ once: true }} variants={fade} transition={{ delay: (i % 4) * 0.08 }}
                className="cc-box group relative overflow-hidden rounded-2xl border border-mint-200 p-6">
                <span className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-3xl opacity-10 transition group-hover:scale-125 group-hover:opacity-20" style={{ background: c }} />
                <span className="relative grid h-14 w-14 place-items-center rounded-2xl text-white shadow-lg transition group-hover:rotate-6" style={{ background: c }}><I className="h-6 w-6" /></span>
                <h3 className="relative mt-4 font-extrabold text-navy">{t}</h3>
                <p className="relative mt-1.5 text-sm leading-relaxed text-slate-600">{d}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- How it works ---------- */}
      <section className="py-20">
        <div className="mx-auto max-w-7xl px-4">
          <div className="text-center"><p className="eyebrow">3 simple steps</p><h2 className="font-display mt-2 text-3xl font-bold text-navy sm:text-4xl">Shuru karna aasaan hai</h2></div>
          <div className="relative mt-12 grid gap-5 md:grid-cols-3">
            <span className="pointer-events-none absolute left-[16%] right-[16%] top-10 hidden border-t-2 border-dashed border-soft/50 md:block" />
            {STEPS.map(([n, t, d], i) => (
              <motion.div key={n} initial="hidden" whileInView="show" viewport={{ once: true }} variants={fade} transition={{ delay: i * 0.1 }} className="cc-box relative rounded-2xl border border-mint-200 p-6 text-center">
                <span className="relative mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-gradient-to-br from-gold-soft to-gold text-xl font-extrabold text-[#0F1B3F] shadow-gold">{n}</span>
                <h3 className="mt-4 text-lg font-bold text-navy">{t}</h3><p className="mt-1 text-sm text-slate-600">{d}</p>
              </motion.div>))}
          </div>
        </div>
      </section>

      {/* ---------- AI ---------- */}
      <section id="ai" className="relative scroll-mt-20 overflow-hidden bg-gradient-to-br from-mint via-cream-50 to-mint py-20 section-fade">
        <div className="dots absolute inset-0 opacity-70" />
        <div className="blob pointer-events-none absolute -right-20 top-0 h-80 w-80 rounded-full bg-soft/25 blur-3xl" />
        <div className="relative mx-auto max-w-7xl px-4">
          <h2 className="font-display flex items-center gap-3 text-3xl font-bold text-navy sm:text-4xl"><span className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-gold-soft to-gold text-[#0F1B3F] shadow-gold"><Bot className="h-6 w-6" /></span> AI jo asli school data se kaam karta hai</h2>
          <p className="mt-3 max-w-2xl text-slate-600">AI sirf wohi data dekhta hai jo login user dekhne ka haq rakhta hai. Important messages bhejne se pehle approval zaroori hai.</p>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{AI.map(([t, d], i) => (
            <motion.div key={t} initial="hidden" whileInView="show" viewport={{ once: true }} variants={fade} transition={{ delay: (i % 3) * 0.08 }} className="cc-box rounded-2xl border border-mint-200 p-5"><Sparkles className="h-5 w-5 text-royal" /><h3 className="mt-2 font-bold text-navy">{t}</h3><p className="mt-1.5 text-sm text-slate-600">{d}</p></motion.div>))}</div>
        </div>
      </section>

      {/* ---------- Security ---------- */}
      <section id="security" className="mx-auto max-w-7xl scroll-mt-20 px-4 py-20">
        <div className="grid items-center gap-10 lg:grid-cols-2">
          <div>
            <p className="eyebrow">Security first</p>
            <h2 className="font-display mt-2 text-3xl font-bold text-navy sm:text-4xl">Security aur privacy pehle</h2>
            <p className="mt-3 text-slate-600">School A ka data School B kabhi nahi dekh sakta, aur Class 9 ka data Class 10 mein nahi aata. Yeh rule sirf screen par nahi, database mein lagaya gaya hai.</p>
            <ul className="mt-6 space-y-3 text-sm">{['Row Level Security har table par (school_id ke saath)', 'Class-level access: teacher sirf apni assigned classes dekhta hai', 'Role based access: Owner, Principal, Accountant, Teacher, Parent, Student', 'Private file storage, school-wise folders', 'Audit logs aur login activity', 'Optional two-factor authentication'].map((x) => <li key={x} className="flex gap-2"><Check className="h-5 w-5 shrink-0 text-royal" />{x}</li>)}</ul>
          </div>
          <div className="grid grid-cols-2 gap-4">{([[Lock, 'Alag data', '#2563EB'], [ShieldCheck, 'RLS security', '#24498C'], [Smartphone, 'Mobile ready', '#0891B2'], [BarChart3, 'Live reports', '#7C5CF6']] as any[]).map(([I, l, c]) => <div key={l} className="card grid place-items-center py-10 text-center"><span className="grid h-16 w-16 place-items-center rounded-2xl text-white shadow-lg" style={{ background: c }}><I className="h-7 w-7" /></span><b className="mt-3 text-navy">{l}</b></div>)}</div>
        </div>
      </section>

      {/* ---------- Pricing ---------- */}
      <section id="pricing" className="mx-auto max-w-7xl scroll-mt-20 px-4 pb-20">
        <p className="eyebrow">Plans</p>
        <h2 className="font-display mt-2 text-3xl font-bold text-navy sm:text-4xl">Pricing (PKR)</h2>
        <p className="mt-3 text-slate-600">Online payment abhi activate nahi; plan activation platform admin karta hai.</p>
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {plans.length === 0 && <p className="text-sm text-slate-500">Plans load ho rahe hain… (Supabase connect hone par yahan database wale plans nazar aayenge)</p>}
          {plans.map((p) => <div key={p.code} className={`card ${p.code === 'professional' ? 'shadow-glow ring-2 ring-gold' : ''}`}>
            {p.code === 'professional' && <span className="mb-2 inline-block rounded-full bg-royal px-2.5 py-0.5 text-[11px] font-bold text-white">Popular</span>}
            <h3 className="font-bold text-navy">{p.name}</h3>
            <div className="mt-3 text-3xl font-extrabold text-navy">{p.monthly_price_pkr ? `PKR ${p.monthly_price_pkr.toLocaleString()}` : 'Free'}<span className="text-sm font-medium text-slate-500">{p.monthly_price_pkr ? '/month' : ''}</span></div>
            {p.annual_price_pkr > 0 && <div className="text-xs text-slate-500">ya PKR {p.annual_price_pkr.toLocaleString()}/year</div>}
            <p className="mt-3 text-sm text-slate-600">{p.student_limit.toLocaleString()} students · {p.user_limit} users</p>
            <ul className="mt-3 space-y-1.5 text-sm">{(p.features || []).map((f: string) => <li key={f} className="flex gap-2"><Check className="h-4 w-4 shrink-0 text-royal" />{f}</li>)}</ul>
            <Link href="/register" className="btn btn-primary mt-5 w-full">Start free trial</Link>
          </div>)}
        </div>
      </section>

      {/* ---------- FAQ ---------- */}
      <section id="faq" className="mx-auto max-w-3xl scroll-mt-20 px-4 pb-20">
        <h2 className="text-3xl font-extrabold text-navy">Aam sawalat</h2>
        <div className="mt-6 space-y-3">{FAQ.map(([q, a], i) => <div key={q} className="card !p-0 overflow-hidden"><button onClick={() => setFaq(faq === i ? null : i)} aria-expanded={faq === i} className="flex min-h-[52px] w-full items-center justify-between gap-3 px-5 py-4 text-left font-semibold text-navy">{q}<ChevronDown className={`h-5 w-5 shrink-0 text-royal transition ${faq === i ? 'rotate-180' : ''}`} /></button>
          <AnimatePresence initial={false}>{faq === i && <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.25 }} className="overflow-hidden"><p className="px-5 pb-4 text-sm text-slate-600">{a}</p></motion.div>}</AnimatePresence></div>)}</div>
      </section>

      <footer id="contact" className="border-t border-gold/40 relative scroll-mt-20 overflow-hidden bg-gradient-to-br from-[#0F1B3F] to-[#08122B] py-12 text-[#D6E2FF]">
        <div className="dots pointer-events-none absolute inset-0 opacity-30" />
        <div className="relative mx-auto grid max-w-7xl gap-8 px-4 md:grid-cols-3">
          <div><Logo light /><p className="mt-3 text-sm">Manage your school intelligently.</p>{profile && school && <div className="mt-4 flex items-center gap-2.5 rounded-2xl bg-white/10 p-2.5"><SchoolLogo path={school.logo_path} name={school.name} size={44} /><div className="min-w-0 text-sm"><div className="truncate font-semibold text-white">{school.name}</div><div className="text-xs text-[#93A8D8]">{school.school_code}</div></div></div>}</div>
          <div className="space-y-2 text-sm"><b className="text-white">Contact Us</b>
            <p className="flex gap-2"><Mail className="h-4 w-4" /> support@yourdomain.com</p><p className="flex gap-2"><Phone className="h-4 w-4" /> +92 300 0000000</p><p className="flex gap-2"><MapPin className="h-4 w-4" /> Lahore, Pakistan</p>
            <p className="text-xs text-[#93A8D8]">(Apni asli contact details app/page.tsx ke footer mein badal dein)</p></div>
          <div className="space-y-2 text-sm"><b className="text-white">Links</b><Link className="block hover:text-white" href="/login">Login</Link><Link className="block hover:text-white" href="/register">Register Your School</Link><Link className="block hover:text-white" href="/install">Install App</Link><a className="block hover:text-white" href="#features">Features</a></div>
        </div>
        <p className="relative mt-8 text-center text-xs text-[#93A8D8]">© {new Date().getFullYear()} Smart School</p>
      </footer>
    </main>
  );
}
