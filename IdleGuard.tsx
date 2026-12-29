'use client';
import { useEffect, useRef, useState } from 'react';
import { ACTIVE_KEY } from '@/lib/session';

// Session expiry: `minutes` tak koi activity na ho to auto logout. Last activity localStorage mein hai,
// is liye tamam tabs aur dobara browser kholne par bhi lagu rehta hai. Expiry se 60 second pehle warning.
export default function IdleGuard({ minutes, onExpire }: { minutes: number; onExpire: () => void }) {
  const [left, setLeft] = useState<number | null>(null);
  const done = useRef(false);
  useEffect(() => {
    const limit = minutes * 60_000; let lastWrite = 0;
    const touch = () => { const n = Date.now(); if (n - lastWrite > 5000) { lastWrite = n; try { localStorage.setItem(ACTIVE_KEY, String(n)); } catch {} } };
    const idle = () => { const t = Number(localStorage.getItem(ACTIVE_KEY) || 0); return t ? Date.now() - t : 0; };
    if (!localStorage.getItem(ACTIVE_KEY)) touch();
    const tick = () => {
      const i = idle();
      if (i >= limit && !done.current) { done.current = true; onExpire(); return; }
      setLeft(limit - i <= 60_000 ? Math.max(0, Math.ceil((limit - i) / 1000)) : null);
    };
    const ev = ['mousedown', 'keydown', 'touchstart', 'scroll', 'mousemove'];
    ev.forEach((e) => window.addEventListener(e, touch, { passive: true }));
    document.addEventListener('visibilitychange', tick);
    tick(); const id = setInterval(tick, 5000);
    return () => { ev.forEach((e) => window.removeEventListener(e, touch)); document.removeEventListener('visibilitychange', tick); clearInterval(id); };
  }, [minutes, onExpire]);
  if (left === null) return null;
  return (
    <div role="alertdialog" className="pop-in fixed inset-x-4 bottom-4 z-[60] mx-auto max-w-sm rounded-2xl border border-amber-200 bg-white p-4 shadow-2xl">
      <p className="text-sm font-semibold text-navy">Session khatam hone wala hai</p>
      <p className="mt-1 text-xs text-slate-600">Koi activity nahi mili. {left} second mein security ke liye logout ho jayega.</p>
      <button className="btn btn-primary mt-3 w-full" onClick={() => { try { localStorage.setItem(ACTIVE_KEY, String(Date.now())); } catch {} setLeft(null); }}>Login rakhein</button>
    </div>
  );
}
