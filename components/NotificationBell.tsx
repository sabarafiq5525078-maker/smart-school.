'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Bell } from 'lucide-react';
import { supabase } from '@/lib/supabase';

const KEY = 'ss_notif_seen';
// Notifications (asli table). "Naye" ka hisab is browser mein yaad rakhe gaye aakhri dekhne ke waqt se hota hai.
export default function NotificationBell() {
  const [items, setItems] = useState<any[]>([]); const [open, setOpen] = useState(false); const [seen, setSeen] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    try { setSeen(Number(localStorage.getItem(KEY) || 0)); } catch {}
    supabase.from('notifications').select('id,title,message,created_at').order('created_at', { ascending: false }).limit(6).then(({ data }) => setItems(data || []));
    const h = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', h); return () => document.removeEventListener('mousedown', h);
  }, []);
  const fresh = items.filter((n) => new Date(n.created_at).getTime() > seen).length;
  const toggle = () => { const o = !open; setOpen(o); if (o) { const now = Date.now(); setSeen(now); try { localStorage.setItem(KEY, String(now)); } catch {} } };
  return (
    <div ref={box} className="relative">
      <button onClick={toggle} aria-label="Notifications" aria-expanded={open} className="relative grid h-10 w-10 place-items-center rounded-full text-navy hover:bg-lilac">
        <Bell className="h-5 w-5" />{fresh > 0 && <span className="absolute right-1.5 top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-pink-500 px-1 text-[10px] font-bold text-white">{fresh}</span>}
      </button>
      {open && (
        <div className="pop-in absolute right-0 z-50 mt-2 w-80 max-w-[88vw] overflow-hidden rounded-2xl border border-mint-200 bg-white shadow-2xl">
          <div className="border-b border-mint-200 px-4 py-3 font-bold text-navy">Notifications</div>
          {items.length === 0 ? <p className="px-4 py-6 text-center text-sm text-slate-500">Abhi koi notification nahi.</p> : items.map((n) => (
            <div key={n.id} className="border-b border-mint-100 px-4 py-3 last:border-0"><div className="text-sm font-semibold text-navy">{n.title}</div>{n.message && <div className="line-clamp-2 text-xs text-slate-500">{n.message}</div>}<div className="mt-0.5 text-[11px] text-slate-400">{new Date(n.created_at).toLocaleString()}</div></div>))}
          <Link href="/dashboard/notifications" onClick={() => setOpen(false)} className="block bg-lilac px-4 py-2.5 text-center text-sm font-semibold text-royal">Sab dekhein</Link>
        </div>
      )}
    </div>
  );
}
