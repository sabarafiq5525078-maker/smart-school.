'use client';
import { useEffect, useState } from 'react';
import { WifiOff, Wifi } from 'lucide-react';

// Internet jaane par wazeh ittela. Smart School online app hai: offline mein kuch bhi "save" nahi hota.
export default function OfflineBanner() {
  const [online, setOnline] = useState(true);
  const [back, setBack] = useState(false);
  useEffect(() => {
    setOnline(navigator.onLine);
    let t: any;
    const on = () => { setOnline(true); setBack(true); clearTimeout(t); t = setTimeout(() => setBack(false), 3500); };
    const off = () => { setOnline(false); setBack(false); };
    window.addEventListener('online', on); window.addEventListener('offline', off);
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); clearTimeout(t); };
  }, []);
  if (online && !back) return null;
  return online ? (
    <div role="status" aria-live="polite" className="no-print fixed inset-x-0 bottom-0 z-[75] flex items-center justify-center gap-2 bg-emerald-600 px-4 py-2.5 text-center text-sm font-semibold text-white">
      <Wifi className="h-4 w-4 shrink-0" /> Internet wapas aa gaya hai.
    </div>
  ) : (
    <div role="alert" aria-live="assertive" className="no-print fixed inset-x-0 bottom-0 z-[75] flex items-center justify-center gap-2 bg-amber-500 px-4 py-2.5 text-center text-sm font-semibold text-amber-950">
      <WifiOff className="h-4 w-4 shrink-0" /> Internet nahi hai. Attendance, fees aur registration tab tak save nahi honge jab tak internet wapas na aaye.
    </div>
  );
}
