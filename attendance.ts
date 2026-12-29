'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { openPrint } from '@/lib/print';

// ---------------------------------------------------------------------------
// Attendance Register - shared helpers. Time zone hamesha Asia/Karachi.
// ---------------------------------------------------------------------------
export const TZ = 'Asia/Karachi';
export type Status = 'present' | 'absent' | 'late' | 'leave';

export const STATUSES: { key: Status; label: string; short: string; solid: string; soft: string; text: string; hex: string }[] = [
  { key: 'present', label: 'Present', short: 'P', solid: 'bg-emerald-500', soft: 'bg-emerald-50', text: 'text-emerald-700', hex: '#10b981' },
  { key: 'absent', label: 'Absent', short: 'A', solid: 'bg-red-500', soft: 'bg-red-50', text: 'text-red-700', hex: '#ef4444' },
  { key: 'late', label: 'Late', short: 'L', solid: 'bg-amber-500', soft: 'bg-amber-50', text: 'text-amber-700', hex: '#f59e0b' },
  { key: 'leave', label: 'Leave', short: 'Lv', solid: 'bg-sky-500', soft: 'bg-sky-50', text: 'text-sky-700', hex: '#0ea5e9' },
];
export const ST: Record<string, (typeof STATUSES)[number]> = Object.fromEntries(STATUSES.map((s) => [s.key, s]));

// ---------- Dates (strings 'YYYY-MM-DD', kabhi browser time zone par bharosa nahi) ----------
export const todayPK = () => new Date().toLocaleDateString('en-CA', { timeZone: TZ });
export const nowPK = () => new Date().toLocaleTimeString('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
const utc = (d: string) => new Date(`${d}T12:00:00Z`);
export const addDays = (d: string, n: number) => new Date(utc(d).getTime() + n * 864e5).toISOString().slice(0, 10);
export const monthOf = (d: string) => d.slice(0, 7);
export const monthStart = (m: string) => `${m.slice(0, 7)}-01`;
export const addMonths = (m: string, n: number) => { const [y, mo] = m.split('-').map(Number); const t = new Date(Date.UTC(y, mo - 1 + n, 1)); return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, '0')}`; };
export const daysInMonth = (m: string) => { const [y, mo] = m.split('-').map(Number); return new Date(Date.UTC(y, mo, 0)).getUTCDate(); };
export const weekday = (d: string) => utc(d).getUTCDay(); // 0 = Sunday
export const fmtLong = (d: string) => utc(d).toLocaleDateString('en-GB', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
export const fmtShort = (d: string) => utc(d).toLocaleDateString('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' });
export const fmtMonth = (m: string) => utc(`${m}-01`).toLocaleDateString('en-GB', { timeZone: 'UTC', month: 'long', year: 'numeric' });
export const fmtTime = (iso: string) => new Date(iso).toLocaleTimeString('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit' });
export const fmtDateTime = (iso: string) => new Date(iso).toLocaleString('en-GB', { timeZone: TZ, day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

// Sirf date (din badalne par hi re-render hota hai)
export function useTodayDate() {
  const [d, setD] = useState(todayPK());
  useEffect(() => { const i = setInterval(() => setD(todayPK()), 15000); return () => clearInterval(i); }, []);
  return d;
}
// Live clock + date: din badalte hi (Karachi midnight) date khud update ho jati hai.
export function useToday() {
  const [t, setT] = useState({ date: todayPK(), time: nowPK() });
  useEffect(() => { const i = setInterval(() => setT({ date: todayPK(), time: nowPK() }), 1000); return () => clearInterval(i); }, []);
  return t;
}

// ---------- Misc ----------
export const className = (c: any) => c ? `${c.name} ${c.section || ''}`.trim() : '';
export const pct = (p: number, l: number, total: number) => (total ? Math.round(((p + l) / total) * 1000) / 10 : null);
export const rollNum = (r: any) => { const n = parseFloat(String(r ?? '').replace(/\D/g, '')); return isNaN(n) ? Number.MAX_SAFE_INTEGER : n; };
export const sortStudents = <T extends { roll_no?: any; full_name?: string }>(a: T[]) => [...a].sort((x, y) => rollNum(x.roll_no) - rollNum(y.roll_no) || String(x.full_name).localeCompare(String(y.full_name)));

// Pakistani number -> international (WhatsApp / tel links)
export function phoneIntl(p: string | null | undefined) {
  const d = String(p || '').replace(/\D/g, ''); if (!d) return '';
  if (d.startsWith('92')) return d; if (d.startsWith('0')) return `92${d.slice(1)}`; return d;
}
export const waLink = (phone: string | null | undefined, text: string) => { const n = phoneIntl(phone); return n ? `https://wa.me/${n}?text=${encodeURIComponent(text)}` : ''; };
export const absentMessage = (school: string, student: string, date: string) =>
  `Assalam o Alaikum. ${school} ki taraf se: aap ke bachay ${student} aaj (${fmtShort(date)}) school mein ghair-hazir (absent) hain. Barae meherbani wajah se agah karein. Shukriya.`;

// Server (Postgres) ki Roman-Urdu error messages seedhi dikhayi jati hain; technical errors saaf kar dete hain.
export function cleanErr(e: any): string {
  const m = String(e?.message || e || 'Kuch ghalat ho gaya.');
  if (m.includes('row-level security') || m.includes('permission denied')) return 'Aap ko is kaam ki ijazat nahi hai.';
  if (m.includes('Failed to fetch') || m.includes('NetworkError')) return 'Internet / server se rabta nahi ho saka. Dobara koshish karein.';
  if (m.includes('duplicate key')) return 'Yeh record pehle se maujood hai.';
  return m;
}
export async function rpc<T = any>(name: string, args: Record<string, any> = {}): Promise<T> {
  // Offline hone par kabhi "save ho gaya" nahi dikhana: data sirf server par pohanchne ke baad hi save mana jata hai
  if (typeof navigator !== 'undefined' && navigator.onLine === false) throw new Error('Internet nahi hai – data server par save NAHI hua. Internet wapas aane par dobara submit karein.');
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw new Error(cleanErr(error));
  return data as T;
}

// ---------- Printing / export ----------
const esc = (s: any) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));
const REPORT_CSS = `<style>
@page{size:A4 portrait;margin:12mm}.land{}
body{font-family:Arial,sans-serif}.hd{text-align:center;border-bottom:3px double #2563EB;padding-bottom:8px;margin-bottom:10px}
.hd h1{font-size:22px;color:#0F1B3F}.hd h2{margin:4px 0 0;font-size:16px;color:#2563EB}
.meta{display:flex;flex-wrap:wrap;gap:6px 24px;font-size:12px;color:#334155;margin:8px 0}
.sum{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0}.sum div{border:1px solid #cbd5e1;border-radius:8px;padding:6px 12px;font-size:12px;min-width:80px;text-align:center}
.sum b{display:block;font-size:18px}.P{background:#d1fae5}.A{background:#fee2e2}.L{background:#fef3c7}.V{background:#e0f2fe}.H{background:#e5e7eb;color:#64748b}
td.c,th.c{text-align:center;padding:3px 2px;font-size:10px}.sig{display:flex;justify-content:space-between;margin-top:46px;font-size:12px}
.sig div{border-top:1px solid #334155;padding-top:4px;min-width:150px;text-align:center}
</style>`;
export function reportHtml(o: { school: string; title: string; meta?: [string, string][]; summary?: [string, string | number, string?][]; headers: string[]; rows: any[][]; landscape?: boolean; signatures?: string[]; raw?: boolean }) {
  const css = REPORT_CSS.replace('A4 portrait', o.landscape ? 'A4 landscape' : 'A4 portrait');
  const meta = (o.meta || []).map(([k, v]) => `<span><b>${esc(k)}:</b> ${esc(v)}</span>`).join('');
  const sum = (o.summary || []).map(([k, v, c]) => `<div class="${c || ''}"><b>${esc(v)}</b>${esc(k)}</div>`).join('');
  const body = o.rows.map((r) => `<tr>${r.map((c) => (o.raw && typeof c === 'object' && c ? `<td class="${c.cls || ''}">${esc(c.t)}</td>` : `<td>${esc(c)}</td>`)).join('')}</tr>`).join('');
  const sig = (o.signatures || ['Class Teacher', 'Principal']).map((s) => `<div>${esc(s)}</div>`).join('');
  return `${css}<div class="hd"><h1>${esc(o.school)}</h1><h2>${esc(o.title)}</h2></div><div class="meta">${meta}<span><b>Generated:</b> ${esc(fmtDateTime(new Date().toISOString()))} (PKT)</span></div>${sum ? `<div class="sum">${sum}</div>` : ''}<table><tr>${o.headers.map((h) => `<th>${esc(h)}</th>`).join('')}</tr>${body}</table><div class="sig">${sig}</div>`;
}
export const printReport = (o: Parameters<typeof reportHtml>[0]) => openPrint(o.title, reportHtml(o));
export const sanitizeFile = (s: string) => s.replace(/[^a-z0-9-_]+/gi, '_').slice(0, 60);
