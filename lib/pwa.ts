// PWA helpers: install prompt ka store (beforeinstallprompt sirf ek dafa aur jaldi aata hai, is liye root par pakda jata hai).
// Yahan koi private data nahi: sirf "install ho sakta hai ya nahi" ki halat.
export type InstallState = { canPrompt: boolean; installed: boolean; ios: boolean };
type BIPEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> };

let deferred: BIPEvent | null = null;
let installed = false;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

export const isStandalone = () => typeof window !== 'undefined' && (!!window.matchMedia?.('(display-mode: standalone)').matches || (navigator as any).standalone === true);
export const isIOS = () => typeof navigator !== 'undefined' && (/iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

export function initPWA() {
  if (typeof window === 'undefined' || (window as any).__ssPwaInit) return;
  (window as any).__ssPwaInit = true;
  installed = isStandalone();
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e as BIPEvent; emit(); });
  window.addEventListener('appinstalled', () => { deferred = null; installed = true; emit(); });
  window.matchMedia?.('(display-mode: standalone)').addEventListener?.('change', (e) => { installed = e.matches || installed; emit(); });
}

export const getInstallState = (): InstallState => ({ canPrompt: !!deferred, installed: installed || isStandalone(), ios: isIOS() });
export function subscribeInstall(fn: () => void) { subs.add(fn); return () => { subs.delete(fn); }; }

export async function promptInstall(): Promise<'accepted' | 'dismissed' | 'unavailable'> {
  if (!deferred) return 'unavailable';
  const ev = deferred; deferred = null; emit();          // browser ek event se sirf ek dafa prompt dikhata hai
  try { await ev.prompt(); const { outcome } = await ev.userChoice; return outcome; } catch { return 'unavailable'; }
}
