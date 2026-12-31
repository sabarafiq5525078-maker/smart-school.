'use client';
import { supabase } from '@/lib/supabase';

// Sirf non-sensitive cheezein browser mein: selected school ka naam/code aur last-activity waqt. Password/token kabhi nahi (token Supabase khud rakhta hai).
export const SEL_KEY = 'ss_selected_school';
export const ACTIVE_KEY = 'ss_last_active';
export type SelectedSchool = { code: string; name: string };

export function getSelectedSchool(): SelectedSchool | null {
  try { const v = JSON.parse(sessionStorage.getItem(SEL_KEY) || 'null'); return v && v.code ? v : null; } catch { return null; }
}
export function setSelectedSchool(s: SelectedSchool) { try { sessionStorage.setItem(SEL_KEY, JSON.stringify(s)); localStorage.setItem(ACTIVE_KEY, String(Date.now())); } catch {} }

// Browser se sab local nishan saaf (school switching / logout par purana data nahi rehta)
export async function wipeLocalData() {
  try { Object.keys(localStorage).filter((k) => k.startsWith('sb-') || k.startsWith('ss_')).forEach((k) => localStorage.removeItem(k)); } catch {}
  try { sessionStorage.clear(); } catch {}
  // Service worker sirf public static files rakhta hai (ss-static-*): unhein rehne dein taake offline page logout ke baad bhi chale.
  // Baaqi har cache saaf. Private data to waise bhi kisi cache mein nahi jata.
  try { if ('caches' in window) (await caches.keys()).filter((k) => !k.startsWith('ss-static-')).forEach((k) => caches.delete(k)); } catch {}
}

// Logout: server par tamam sessions/refresh tokens khatam (scope global), local data saaf, hard reload (memory bhi saaf).
export async function secureSignOut(to = '/login') {
  try { await supabase.auth.signOut({ scope: 'global' }); } catch { try { await supabase.auth.signOut({ scope: 'local' }); } catch {} }
  await wipeLocalData();
  window.location.replace(to);
}
