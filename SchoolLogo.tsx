'use client';
import { useEffect, useState } from 'react';
import { resolveLogoUrl } from '@/lib/logo';

// School ka logo: asli tanasub (aspect ratio) barqarar – object-contain, kabhi stretch/crop nahi.
// Logo na ho ya load na ho to school ke pehle harf ka saaf badge (nakli logo kabhi nahi).
export default function SchoolLogo({ path, name, size = 40, className = '', rounded = 'rounded-xl' }: { path?: string | null; name?: string; size?: number; className?: string; rounded?: string }) {
  const [url, setUrl] = useState(''); const [bad, setBad] = useState(false);
  useEffect(() => { let on = true; setBad(false); resolveLogoUrl(path).then((u) => on && setUrl(u)).catch(() => on && setUrl('')); return () => { on = false; }; }, [path]);
  const box = { width: size, height: size } as const;
  if (url && !bad) return <span className={`inline-grid shrink-0 place-items-center overflow-hidden border border-mint-200 bg-ivory ${rounded} ${className}`} style={box}><img src={url} alt={name ? `${name} logo` : 'School logo'} onError={() => setBad(true)} className="max-h-full max-w-full object-contain" style={{ width: '100%', height: '100%', padding: Math.round(size * 0.06) }} loading="lazy" decoding="async" /></span>;
  return <span className={`inline-grid shrink-0 place-items-center bg-mint font-bold text-royal ${rounded} ${className}`} style={{ ...box, fontSize: size * 0.42 }} aria-label={name}>{(name || 'S').trim().slice(0, 1).toUpperCase()}</span>;
}

// Print/PDF jaise jagah ke liye logo ka seedha URL
export function useLogoUrl(path?: string | null) {
  const [url, setUrl] = useState('');
  useEffect(() => { let on = true; resolveLogoUrl(path).then((u) => on && setUrl(u)).catch(() => on && setUrl('')); return () => { on = false; }; }, [path]);
  return url;
}
