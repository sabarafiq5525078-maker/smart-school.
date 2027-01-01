'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, CheckCircle2, Download, Monitor, ShieldCheck, Smartphone, Tablet } from 'lucide-react';
import Logo from '@/components/Logo';
import { usePWAInstall } from '@/components/InstallApp';

type Plat = 'desktop' | 'android' | 'ios';

const STEPS: { key: Plat; title: string; icon: any; steps: string[] }[] = [
  { key: 'desktop', title: 'Windows / Laptop (Chrome ya Edge)', icon: Monitor, steps: [
    'Google Chrome ya Microsoft Edge mein is website ka link kholein aur login page tak aayein.',
    'Chrome: address bar ke right side mein "Install" ka nishan (monitor aur neeche teer) dabayein. Nazar na aaye to ⋮ menu → Cast, save and share → Install page as app.',
    'Edge: address bar ka install nishan dabayein, ya ⋯ menu → Apps → Install this site as an app.',
    'Aane wali window mein Install dabayein. Edge mein Desktop shortcut aur Start pin ke options bhi aate hain – tick kar lein.',
    'Smart School ab Start Menu / Desktop par apne SM logo ke saath hai aur alag window mein khulta hai.',
  ] },
  { key: 'android', title: 'Android mobile (Chrome)', icon: Smartphone, steps: [
    'Chrome mein website kholein.',
    'Upar ⋮ menu dabayein → Install app (ya Add to Home screen) → Install.',
    'App ka SM icon home screen par aa jata hai; wahan se dabane par poori screen app ki tarah khulta hai.',
  ] },
  { key: 'ios', title: 'iPhone / iPad (Safari)', icon: Tablet, steps: [
    'Safari mein website kholein (iPhone par install ke liye Safari istemal karein).',
    'Neeche (iPad par upar) Share ka nishan dabayein.',
    'Neeche scroll kar ke "Add to Home Screen" chunein → Add.',
    'Home screen par Smart School ka icon aa jata hai aur woh browser bar ke baghair khulta hai.',
  ] },
];

export default function InstallPage() {
  const { canPrompt, installed, ios, install } = usePWAInstall();
  const [plat, setPlat] = useState<Plat>('desktop');
  const [msg, setMsg] = useState('');
  useEffect(() => { const ua = navigator.userAgent; setPlat(ios ? 'ios' : /android/i.test(ua) ? 'android' : 'desktop'); }, [ios]);

  return (
    <main className="min-h-screen px-4 py-8">
      <div className="mx-auto max-w-3xl space-y-5">
        <div className="flex items-center justify-between">
          <Link href="/"><Logo spin={false} size={40} /></Link>
          <Link href="/login" className="inline-flex items-center gap-1 text-sm font-semibold text-royal hover:underline"><ArrowLeft className="h-4 w-4" /> Login</Link>
        </div>

        <div className="card relative overflow-hidden text-center">
          <h1 className="text-2xl font-extrabold text-navy sm:text-3xl">Smart School app install karein</h1>
          <p className="mx-auto mt-2 max-w-xl text-sm text-slate-600">Ek dafa install karein, phir Smart School Start Menu / Desktop / Home Screen se apni alag window mein khulta hai – koi complicated setup nahi.</p>
          {installed ? (
            <p className="mt-5 inline-flex items-center gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700"><CheckCircle2 className="h-5 w-5" /> Smart School is device par install hai.</p>
          ) : canPrompt ? (
            <div className="mt-5"><button className="btn btn-primary !px-6" onClick={async () => { const r = await install(); setMsg(r === 'accepted' ? 'Install ho raha hai…' : r === 'dismissed' ? 'Install nahi kiya gaya. Jab chahein dobara try karein.' : 'Is browser mein install ka option neeche diye steps se milega.'); }}><Download className="h-5 w-5" /> Install Smart School</button>{msg && <p className="mt-2 text-sm text-slate-600">{msg}</p>}</div>
          ) : (
            <p className="mt-5 rounded-xl bg-lilac px-4 py-3 text-sm text-navy">Agar install ka button nazar nahi aa raha to apne device ke neeche diye gaye steps follow karein.</p>
          )}
        </div>

        <div className="grid gap-4">
          {STEPS.map((s) => (
            <section key={s.key} className={`card ${plat === s.key ? 'ring-2 ring-royal/40' : ''}`}>
              <h2 className="flex items-center gap-2 font-bold text-navy"><s.icon className="h-5 w-5 text-royal" /> {s.title}{plat === s.key && <span className="ml-auto rounded-full bg-royal/10 px-2 py-0.5 text-[11px] font-bold text-royal">Aap ka device</span>}</h2>
              <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm text-slate-700">{s.steps.map((t, i) => <li key={i}>{t}</li>)}</ol>
            </section>
          ))}
        </div>

        <div className="card space-y-2 text-sm text-slate-700">
          <h2 className="flex items-center gap-2 font-bold text-navy"><ShieldCheck className="h-5 w-5 text-royal" /> Zaroori baatein</h2>
          <ul className="list-disc space-y-1 pl-5">
            <li>Smart School ko internet chahiye. Internet na ho to app ek offline page dikhati hai; attendance, fees aur registration tab tak save <b>nahi</b> hoti jab tak internet wapas na aaye.</li>
            <li>Students, attendance, fees ka koi record is device ke browser cache mein save nahi hota; sab kuch server ke database mein rehta hai. Logout par local nishan saaf ho jate hain.</li>
            <li>Naya version aane par app khud batati hai aur &ldquo;Update karein&rdquo; dabane se update ho jati hai. Aap ka data safe rehta hai.</li>
            <li>Hatane ke liye: Windows mein Settings → Apps ya app window ke ⋮ menu → Uninstall; Android/iPhone mein icon daba kar rakhein → Remove/Uninstall.</li>
          </ul>
        </div>
      </div>
    </main>
  );
}
