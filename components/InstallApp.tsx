'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Download, Share, X } from 'lucide-react';
import { getInstallState, promptInstall, subscribeInstall, type InstallState } from '@/lib/pwa';

export function usePWAInstall() {
  const [s, setS] = useState<InstallState>({ canPrompt: false, installed: false, ios: false });
  useEffect(() => { const u = () => setS(getInstallState()); u(); return subscribeInstall(u); }, []);
  return { ...s, install: promptInstall };
}

const KEY = 'pwa_install_dismissed';   // 'ss_' se shuru nahi: logout par bhi yaad rehta hai (is mein koi private data nahi)

// Chhota, band ho sakne wala "Install" card (login, home aur dashboard par). 14 din ke liye chhup jata hai.
export function InstallBanner() {
  const path = usePathname() || '';
  const { canPrompt, installed, ios, install } = usePWAInstall();
  const [hidden, setHidden] = useState(true);
  useEffect(() => { try { setHidden(Date.now() - Number(localStorage.getItem(KEY) || 0) < 14 * 864e5); } catch { setHidden(false); } }, []);
  const where = path === '/' || path === '/login' || path.startsWith('/dashboard');
  if (hidden || installed || !where || !(canPrompt || ios)) return null;
  const close = () => { setHidden(true); try { localStorage.setItem(KEY, String(Date.now())); } catch {} };
  return (
    <div role="region" aria-label="Install Smart School" className="pop-in no-print fixed inset-x-3 bottom-3 z-[65] rounded-2xl border border-mint-200 bg-white p-3.5 shadow-2xl sm:left-auto sm:right-4 sm:max-w-sm">
      <button onClick={close} aria-label="Band karein" className="absolute right-2 top-2 grid h-8 w-8 place-items-center rounded-full text-slate-400 hover:bg-lilac"><X className="h-4 w-4" /></button>
      <div className="flex items-start gap-3 pr-6">
        <img src="/icon-192.png" alt="" width={44} height={44} className="h-11 w-11 shrink-0 rounded-xl" />
        <div className="min-w-0">
          <p className="text-sm font-bold text-navy">Smart School app install karein</p>
          {canPrompt
            ? <p className="text-xs text-slate-600">Desktop / mobile par alag window mein, ek click se khulne wali app.</p>
            : <p className="text-xs text-slate-600">iPhone/iPad: Safari mein <Share className="inline h-3.5 w-3.5 align-text-bottom" /> Share dabayein, phir <b>Add to Home Screen</b>.</p>}
          <div className="mt-2 flex gap-2">
            {canPrompt
              ? <button className="btn btn-primary !min-h-[40px] !px-3 !py-2" onClick={async () => { const r = await install(); if (r === 'accepted') close(); }}><Download className="h-4 w-4" /> Install</button>
              : <Link href="/install" className="btn btn-primary !min-h-[40px] !px-3 !py-2">Poori guide</Link>}
          </div>
        </div>
      </div>
    </div>
  );
}

// Dashboard ke user menu ke liye "Install app" item
export function InstallMenuItem() {
  const { canPrompt, installed, ios, install } = usePWAInstall();
  if (installed || !(canPrompt || ios)) return null;
  const cls = 'block w-full rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-navy hover:bg-lilac';
  return canPrompt ? <button onClick={() => { install(); }} className={cls}>Install app</button> : <Link href="/install" className={cls}>Install app</Link>;
}
