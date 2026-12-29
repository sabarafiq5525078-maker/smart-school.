'use client';
import { useEffect, useRef, useState } from 'react';
import { initPWA } from '@/lib/pwa';

// Service worker register karta hai, naye version ko dhoondta hai aur user ko "Update" ka option deta hai.
// Update sirf user ke click par lagta hai, taake attendance/form bharte waqt page achanak reload na ho.
export default function SWRegister() {
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null);
  const [updating, setUpdating] = useState(false);
  const wanted = useRef(false);   // reload sirf tab jab user ne update manga ho (pehli install par nahi)
  const reloaded = useRef(false);

  useEffect(() => {
    initPWA();
    if (!('serviceWorker' in navigator)) return;
    if (process.env.NODE_ENV !== 'production') {   // development mein purani cache se confusion na ho
      navigator.serviceWorker.getRegistrations().then((rs) => rs.forEach((r) => r.unregister())).catch(() => {});
      return;
    }
    let reg: ServiceWorkerRegistration | undefined;
    const track = (r: ServiceWorkerRegistration) => {
      if (r.waiting && navigator.serviceWorker.controller) setWaiting(r.waiting);
      r.addEventListener('updatefound', () => {
        const w = r.installing; if (!w) return;
        w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) setWaiting(w); });
      });
    };
    navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' })
      .then((r) => { reg = r; track(r); r.update().catch(() => {}); }).catch(() => {});
    const check = () => { reg?.update().catch(() => {}); };
    const onVisible = () => { if (document.visibilityState === 'visible') check(); };
    const timer = setInterval(check, 30 * 60_000);
    const onController = () => { if (!wanted.current || reloaded.current) return; reloaded.current = true; window.location.reload(); };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', check);
    navigator.serviceWorker.addEventListener('controllerchange', onController);
    return () => {
      clearInterval(timer); document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', check); navigator.serviceWorker.removeEventListener('controllerchange', onController);
    };
  }, []);

  const apply = () => {
    if (!waiting) return;
    wanted.current = true; setUpdating(true);
    waiting.postMessage({ type: 'SKIP_WAITING' });
    setTimeout(() => { if (!reloaded.current) { reloaded.current = true; window.location.reload(); } }, 4000); // failsafe
  };

  if (!waiting) return null;
  return (
    <div role="alertdialog" aria-live="polite" className="pop-in no-print fixed inset-x-4 bottom-4 z-[70] mx-auto max-w-sm rounded-2xl border border-mint-200 bg-white p-4 shadow-2xl">
      <p className="text-sm font-bold text-navy">Smart School ka naya version tayyar hai</p>
      <p className="mt-1 text-xs text-slate-600">Update se aap ka server par save kiya hua data bilkul safe rehta hai. Agar attendance ya koi form bhar rahe hain to pehle submit kar lein, phir Update dabayein.</p>
      <div className="mt-3 flex gap-2">
        <button className="btn btn-primary flex-1" onClick={apply} disabled={updating}>{updating ? 'Update ho raha hai…' : 'Update karein'}</button>
        {!updating && <button className="btn btn-ghost" onClick={() => setWaiting(null)}>Baad mein</button>}
      </div>
    </div>
  );
}
