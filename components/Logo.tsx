'use client';
import { useId } from 'react';

// SM monogram: gehre purple/navy ka rounded-square badge, sunehri kinara, andar champagne-gold "SM".
// Halki chamak (sheen) aur ek chhota sitara aahista aahista chamakte hain; hover par logo thora uthta hai.
// `spin` ka naam purane code ke liye wahi rakha gaya hai – ab yeh chamak ko on/off karta hai.
// prefers-reduced-motion mein animation band ho jati hai (globals.css).
export function LogoMark({ size = 44, spin = true, className = '' }: { size?: number; spin?: boolean; className?: string }) {
  const id = useId().replace(/:/g, '');
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={`logo-wrap ${className}`} role="img" aria-label="Smart School logo" style={{ overflow: 'visible' }}>
      <defs>
        <linearGradient id={`b${id}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#1D4ED8" /><stop offset=".55" stopColor="#0F1B3F" /><stop offset="1" stopColor="#08122B" /></linearGradient>
        <linearGradient id={`g${id}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#67E8F9" /><stop offset=".5" stopColor="#06B6D4" /><stop offset="1" stopColor="#0891B2" /></linearGradient>
        <clipPath id={`c${id}`}><rect x="3" y="3" width="58" height="58" rx="17" /></clipPath>
      </defs>
      <rect x="3" y="3" width="58" height="58" rx="17" fill={`url(#b${id})`} />
      <rect x="3" y="3" width="58" height="58" rx="17" fill="none" stroke={`url(#g${id})`} strokeWidth="2.2" />
      <rect x="7.5" y="7.5" width="49" height="49" rx="13" fill="none" stroke="#67E8F9" strokeOpacity=".28" strokeWidth=".8" />
      <g fill="none" stroke={`url(#g${id})`} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M29 24.2c-.9-3-6.8-3.6-8.2-.3-1.5 3.6 3.6 5 6.3 6.4 3.1 1.6 3.6 5.9.3 7.6-3.1 1.6-7 .3-7.6-2.4" />
        <path d="M32.5 41V23.5L39.5 33.5l7-10V41" />
      </g>
      <path d="M49 12.5l1.1 2.7 2.7 1.1-2.7 1.1L49 20l-1.1-2.6-2.7-1.1 2.7-1.1z" fill="#67E8F9" className={spin ? 'logo-twinkle' : ''} />
      {spin && (
        <g clipPath={`url(#c${id})`}><rect x="-20" y="-4" width="14" height="72" fill="#fff" opacity=".22" className="logo-sheen" /></g>
      )}
    </svg>
  );
}

export default function Logo({ light = false, size = 40, spin = true, text = true, stacked = false }: { light?: boolean; size?: number; spin?: boolean; text?: boolean; stacked?: boolean }) {
  return (
    <span className={`flex items-center gap-2.5 font-extrabold tracking-tight ${stacked ? 'flex-col !gap-1' : ''}`}>
      <LogoMark size={size} spin={spin} />
      {text && (
        <span className={`leading-none ${light ? 'text-white' : 'text-navy'}`}>
          <span className="font-display block text-[19px] font-bold tracking-[0.1em]">SMART</span>
          <span className={`mt-0.5 block text-[10.5px] font-bold tracking-[0.46em] ${light ? 'text-gold-soft' : 'text-gold-deep'}`}>SCHOOL</span>
        </span>
      )}
    </span>
  );
}
