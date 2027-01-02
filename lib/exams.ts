// Examination Management: constants + chhote helpers (koi data yahan store nahi hota, sab Supabase mein hai).
import { supabase } from '@/lib/supabase';

export const EXAM_TYPES = [
  'Monthly Test', 'Weekly Test', 'Class Test', 'Mid-Term Examination', 'Send-Up Examination', 'Pre-Board Examination',
  'Annual Examination', 'Final-Term Examination', 'Half-Yearly Examination', 'Surprise Test', 'Practical Examination',
  'Oral Test', 'Entry Test', 'Special Examination',
] as const;

export const TYPE_COLOR: Record<string, string> = {
  'Monthly Test': '#2563EB', 'Weekly Test': '#0891B2', 'Class Test': '#4F46E5', 'Mid-Term Examination': '#7C3AED',
  'Send-Up Examination': '#C026D3', 'Pre-Board Examination': '#DB2777', 'Annual Examination': '#DC2626',
  'Final-Term Examination': '#EA580C', 'Half-Yearly Examination': '#D97706', 'Surprise Test': '#CA8A04',
  'Practical Examination': '#059669', 'Oral Test': '#0D9488', 'Entry Test': '#0284C7', 'Special Examination': '#475569',
};
export const typeColor = (t?: string | null) => (t && TYPE_COLOR[t]) || '#475569';

export type ExamStatus = 'upcoming' | 'ongoing' | 'completed' | 'unscheduled';
export const STATUS_LABEL: Record<ExamStatus, string> = { upcoming: 'Upcoming', ongoing: 'Ongoing', completed: 'Completed', unscheduled: 'Not scheduled' };
export const STATUS_STYLE: Record<ExamStatus, string> = {
  upcoming: 'bg-blue-50 text-blue-700 ring-blue-200', ongoing: 'bg-amber-50 text-amber-700 ring-amber-200',
  completed: 'bg-emerald-50 text-emerald-700 ring-emerald-200', unscheduled: 'bg-slate-100 text-slate-600 ring-slate-200',
};

const p2 = (n: number) => String(n).padStart(2, '0');
export const todayISO = () => { const d = new Date(); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; };
export const hhmm = (t?: string | null) => (t ? String(t).slice(0, 5) : '');
export const fmtTime = (t?: string | null) => {
  if (!t) return '—'; const [h, m] = String(t).split(':').map(Number); const ap = h >= 12 ? 'PM' : 'AM';
  return `${((h + 11) % 12) + 1}:${p2(m)} ${ap}`;
};
export const fmtDate = (d?: string | null) => {
  if (!d) return '—'; const [y, m, day] = d.split('-').map(Number);
  return new Date(y, m - 1, day).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
};
export const dayName = (d?: string | null) => {
  if (!d) return ''; const [y, m, day] = d.split('-').map(Number);
  return new Date(y, m - 1, day).toLocaleDateString('en-GB', { weekday: 'long' });
};
export const classLabel = (c?: { name?: string; section?: string | null } | null) => (c ? `${c.name || ''} ${c.section || ''}`.trim() : '—');

// Status: tareekh + waqt se (browser ka local waqt). End time na ho to poora din ongoing.
export function examStatus(e: { start_date?: string | null; end_date?: string | null; start_time?: string | null; end_time?: string | null }, now = new Date()): ExamStatus {
  if (!e.start_date) return 'unscheduled';
  const [y, m, d] = e.start_date.split('-').map(Number);
  const [ey, em, ed] = (e.end_date || e.start_date).split('-').map(Number);
  const [sh, sm] = (e.start_time ? hhmm(e.start_time) : '00:00').split(':').map(Number);
  const [eh, emin] = (e.end_time ? hhmm(e.end_time) : '23:59').split(':').map(Number);
  const start = new Date(y, m - 1, d, sh, sm, 0);
  const end = new Date(ey, em - 1, ed, eh, emin, 59);
  if (now < start) return 'upcoming';
  if (now > end) return 'completed';
  return 'ongoing';
}

// Academic year (Pakistan: April se March). Misal: Dec 2026 => 2026-2027
export function currentAcademicYear(now = new Date()) {
  const y = now.getFullYear(); return now.getMonth() >= 3 ? `${y}-${y + 1}` : `${y - 1}-${y}`;
}
export function yearOptions(extra: (string | null | undefined)[] = []) {
  const y = new Date().getFullYear(); const set = new Set<string>();
  for (let i = y + 1; i >= y - 8; i--) set.add(`${i - 1}-${i}`);
  extra.forEach((x) => x && set.add(x));
  return Array.from(set).sort().reverse();
}

// ---- Files (private bucket 'school-files', folder: <school>/exams/<class>/<kind>/...) ----
export const ALLOWED_FILE = ['application/pdf', 'image/png', 'image/jpeg', 'image/webp'];
export const MAX_FILE = 10 * 1024 * 1024;
export function validateFile(f: File): string | null {
  if (!ALLOWED_FILE.includes(f.type)) return 'Sirf PDF, PNG, JPG ya WEBP file allowed hai.';
  if (f.size > MAX_FILE) return 'File 10MB se choti honi chahiye.';
  if (f.size === 0) return 'File khali hai.';
  return null;
}
export const safeName = (n: string) => n.replace(/[^\w.\-]+/g, '_').slice(-80);
export function examFilePath(schoolId: string, classId: string, kind: 'papers' | 'datesheets', fileName: string) {
  return `${schoolId}/exams/${classId}/${kind}/${Date.now()}-${safeName(fileName)}`;
}
export async function uploadExamFile(schoolId: string, classId: string, kind: 'papers' | 'datesheets', file: File) {
  const bad = validateFile(file); if (bad) throw new Error(bad);
  const path = examFilePath(schoolId, classId, kind, file.name);
  const { error } = await supabase.storage.from('school-files').upload(path, file, { contentType: file.type, upsert: false });
  if (error) throw new Error(error.message);
  return path;
}
export async function removeExamFile(path?: string | null) {
  if (path) await supabase.storage.from('school-files').remove([path]);
}
// Download / dekhna: 60 second ka signed URL. Aur kisi ko file nahi milti (RLS: admin ya us class ka teacher).
export async function openExamFile(path: string, download?: string) {
  const { data, error } = await supabase.storage.from('school-files').createSignedUrl(path, 60, download ? { download } : undefined);
  if (error || !data?.signedUrl) { alert(error?.message || 'File nahi mili ya aap ko ijazat nahi.'); return; }
  const a = document.createElement('a'); a.href = data.signedUrl; a.target = '_blank'; a.rel = 'noopener'; document.body.appendChild(a); a.click(); a.remove();
}

export const pctGrade = (p: number) => (p >= 80 ? 'A1' : p >= 70 ? 'A' : p >= 60 ? 'B' : p >= 50 ? 'C' : p >= 40 ? 'D' : p >= 33 ? 'E' : 'F');

export const errText = (m: string) =>
  (typeof navigator !== 'undefined' && navigator.onLine === false) || m.includes('Failed to fetch') ? 'Internet nahi hai – data server par save NAHI hua.'
    : m.includes('duplicate key') ? 'Yeh record pehle se mojood hai.' : m.includes('row-level security') ? 'Aap ko is action ki ijazat nahi.' : m;
