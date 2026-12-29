'use client';
import { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';

export const THEME_KEY = 'ss-theme';

// Light / Dark switch. Pasand localStorage mein save hoti hai aur app/layout.tsx ki chhoti script
// page khulte hi laga deti hai (isliye dobara kholne par bhi wahi theme rehti hai, aur safed jhalak nahi aati).
export default function ThemeToggle({ className = '' }: { className?: string }) {
  const [dark, setDark] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setDark(document.documentElement.classList.contains('dark')); setReady(true);
    const sync = (e: StorageEvent) => { if (e.key === THEME_KEY) { const d = e.newValue === 'dark'; document.documentElement.classList.toggle('dark', d); setDark(d); } };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);

  const toggle = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle('dark', next);
    try { localStorage.setItem(THEME_KEY, next ? 'dark' : 'light'); } catch { /* private mode: is session ke liye kaam karega */ }
  };

  return (
    <button type="button" onClick={toggle} className={`theme-btn no-print ${className}`} aria-label={dark ? 'Switch to Dark Green theme' : 'Switch to Dark Blue theme'} aria-pressed={dark} title={dark ? 'Dark Green' : 'Dark Blue'}>
      {ready && dark ? <Sun className="h-5 w-5 text-gold" /> : <Moon className="h-5 w-5" />}
    </button>
  );
}
