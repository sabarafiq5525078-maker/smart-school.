'use client';
import { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';

export const ANIM_KEY = 'ss-anim';

// Rang-badalte boxes ka On/Off option. Pasand localStorage mein save hoti hai; app/layout.tsx ki script page khulte hi laga deti hai.
export default function AnimToggle({ className = '' }: { className?: string }) {
  const [on, setOn] = useState(true);
  useEffect(() => { setOn(!document.documentElement.classList.contains('cc-off')); }, []);
  const toggle = () => {
    const next = !on;
    setOn(next);
    document.documentElement.classList.toggle('cc-off', !next);
    try { localStorage.setItem(ANIM_KEY, next ? 'on' : 'off'); } catch { /* private mode */ }
  };
  return (
    <button type="button" onClick={toggle} className={`anim-btn no-print ${className}`} aria-pressed={on} aria-label={on ? 'Colour animation band karein' : 'Colour animation chalayein'} title={on ? 'Colour animation: ON' : 'Colour animation: OFF'}>
      <Sparkles className="h-5 w-5" />
    </button>
  );
}
