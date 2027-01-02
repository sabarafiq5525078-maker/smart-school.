// Date sheet, class result aur student result card ke print / "Save as PDF" documents.
// Browser ka Print dialog istemal hota hai (Urdu/English dono bilkul sahi chhapte hain); logo ke load hone ka intezar hota hai.
import { dayName, fmtDate, fmtTime } from '@/lib/exams';

const esc = (s: any) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));

const CSS = `*{box-sizing:border-box}body{font-family:Arial,Helvetica,sans-serif;color:#0F1B3F;margin:0;padding:22px;font-size:13px}
.hd{display:flex;align-items:center;gap:14px;border-bottom:3px solid #2563EB;padding-bottom:10px;margin-bottom:12px}
.hd img{max-height:64px;max-width:120px;width:auto;height:auto;object-fit:contain}.hd h1{margin:0;font-size:22px}.hd p{margin:2px 0 0;color:#475569;font-size:12px}
h2{margin:6px 0 2px;font-size:17px;color:#2563EB}.meta{display:flex;flex-wrap:wrap;gap:6px 22px;margin:8px 0 10px;font-size:12.5px}.meta b{color:#334155}
table{border-collapse:collapse;width:100%;margin-top:8px}th,td{border:1px solid #94A3B8;padding:6px 8px;text-align:left;font-size:12.5px}th{background:#E8F0FF}
td.n,th.n{text-align:right}.pass{color:#047857;font-weight:700}.fail{color:#B91C1C;font-weight:700}.box{border:1px solid #94A3B8;border-radius:8px;padding:8px 10px;margin-top:10px;font-size:12.5px;white-space:pre-wrap}
.sign{display:flex;justify-content:space-between;margin-top:46px;font-size:12px}.sign div{border-top:1px solid #0F1B3F;padding-top:4px;min-width:150px;text-align:center}
.muted{color:#64748B;font-size:11px}.card{page-break-after:always;break-after:page}.card:last-child{page-break-after:auto;break-after:auto}
.sum{display:flex;gap:10px;flex-wrap:wrap;margin:8px 0}.sum div{border:1px solid #94A3B8;border-radius:8px;padding:6px 12px;min-width:110px}.sum b{display:block;font-size:16px}`;

export function openPrintDoc(title: string, body: string, landscape = false) {
  const w = window.open('', '_blank');
  if (!w) { alert('Popup block ho gaya: print/PDF ke liye is site ke popup allow karein.'); return; }
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>@page{size:A4 ${landscape ? 'landscape' : 'portrait'};margin:10mm}${CSS}</style></head><body>${body}
<script>window.onload=function(){var im=[].slice.call(document.images);Promise.all(im.map(function(i){return i.complete?1:new Promise(function(r){i.onload=i.onerror=r})})).then(function(){setTimeout(function(){window.print()},250)})}<\/script></body></html>`);
  w.document.close();
}

export const header = (school: string, logoUrl: string, sub?: string) =>
  `<div class="hd">${logoUrl ? `<img src="${esc(logoUrl)}" alt="">` : ''}<div><h1>${esc(school)}</h1>${sub ? `<p>${esc(sub)}</p>` : ''}</div></div>`;

export type SheetRow = { exam_date: string; start_time?: string | null; end_time?: string | null; subject: string; room?: string | null; invigilator?: string | null; notes?: string | null };

export function dateSheetHtml(o: { school: string; logoUrl: string; examName: string; examType?: string | null; className: string; year?: string | null; rows: SheetRow[]; instructions?: string | null }) {
  const rows = [...o.rows].sort((a, b) => (a.exam_date + (a.start_time || '')).localeCompare(b.exam_date + (b.start_time || '')));
  return `${header(o.school, o.logoUrl, 'Examination Date Sheet')}<h2>${esc(o.examName)}</h2>
  <div class="meta"><span><b>Class:</b> ${esc(o.className)}</span>${o.examType ? `<span><b>Type:</b> ${esc(o.examType)}</span>` : ''}${o.year ? `<span><b>Session:</b> ${esc(o.year)}</span>` : ''}</div>
  <table><tr><th>#</th><th>Date</th><th>Day</th><th>Subject</th><th>Time</th><th>Room</th><th>Invigilator</th></tr>
  ${rows.map((r, i) => `<tr><td>${i + 1}</td><td>${esc(fmtDate(r.exam_date))}</td><td>${esc(dayName(r.exam_date))}</td><td><b>${esc(r.subject)}</b></td><td>${r.start_time ? `${esc(fmtTime(r.start_time))}${r.end_time ? ' – ' + esc(fmtTime(r.end_time)) : ''}` : '—'}</td><td>${esc(r.room || '—')}</td><td>${esc(r.invigilator || '—')}</td></tr>`).join('')}</table>
  ${o.instructions ? `<div class="box"><b>Instructions</b>\n${esc(o.instructions)}</div>` : ''}
  <div class="sign"><div>Class Teacher</div><div>Examination In-charge</div><div>Principal</div></div><p class="muted">Generated: ${new Date().toLocaleString('en-GB')}</p>`;
}

export function dateSheetText(o: { school: string; examName: string; className: string; rows: SheetRow[] }) {
  const rows = [...o.rows].sort((a, b) => (a.exam_date + (a.start_time || '')).localeCompare(b.exam_date + (b.start_time || '')));
  return [`*${o.school}*`, `Date Sheet – ${o.examName}`, `Class: ${o.className}`, '',
    ...rows.map((r) => `${fmtDate(r.exam_date)} (${dayName(r.exam_date)}) – ${r.subject}${r.start_time ? ', ' + fmtTime(r.start_time) + (r.end_time ? ' – ' + fmtTime(r.end_time) : '') : ''}${r.room ? ', Room ' + r.room : ''}`)].join('\n');
}

export type CardData = {
  student: { id?: string; full_name: string; student_code?: string; roll_no?: string | null; father_name?: string | null };
  subjects: { name: string; total: number; obtained: number; pct: number; grade: string; result: string }[];
  total: number; obtained: number; pct: number; grade: string; result: string; position?: number | null; outOf?: number;
};

export function resultCardHtml(o: { school: string; logoUrl: string; examName: string; className: string; year?: string | null; card: CardData; last?: boolean }) {
  const c = o.card;
  return `<div class="card">${header(o.school, o.logoUrl, 'Result Card')}<h2>${esc(o.examName)}</h2>
  <div class="meta"><span><b>Student:</b> ${esc(c.student.full_name)}</span><span><b>Father:</b> ${esc(c.student.father_name || '—')}</span><span><b>Student ID:</b> ${esc(c.student.student_code || '—')}</span><span><b>Roll No:</b> ${esc(c.student.roll_no || '—')}</span><span><b>Class:</b> ${esc(o.className)}</span>${o.year ? `<span><b>Session:</b> ${esc(o.year)}</span>` : ''}</div>
  <table><tr><th>#</th><th>Subject</th><th class="n">Total</th><th class="n">Obtained</th><th class="n">%</th><th>Grade</th><th>Result</th></tr>
  ${c.subjects.map((s, i) => `<tr><td>${i + 1}</td><td>${esc(s.name)}</td><td class="n">${s.total}</td><td class="n">${s.obtained}</td><td class="n">${s.pct.toFixed(1)}</td><td>${esc(s.grade)}</td><td class="${s.result === 'Pass' ? 'pass' : 'fail'}">${esc(s.result)}</td></tr>`).join('')}
  <tr><th colspan="2">Grand Total</th><th class="n">${c.total}</th><th class="n">${c.obtained}</th><th class="n">${c.pct.toFixed(1)}</th><th>${esc(c.grade)}</th><th class="${c.result === 'Pass' ? 'pass' : 'fail'}">${esc(c.result)}</th></tr></table>
  <div class="sum"><div>Percentage<b>${c.pct.toFixed(2)}%</b></div><div>Grade<b>${esc(c.grade)}</b></div><div>Result<b class="${c.result === 'Pass' ? 'pass' : 'fail'}">${esc(c.result)}</b></div>${c.position ? `<div>Position<b>${c.position} / ${c.outOf}</b></div>` : ''}</div>
  <p class="muted">Grading: A1 80%+, A 70%+, B 60%+, C 50%+, D 40%+, E 33%+, F below 33%.</p>
  <div class="sign"><div>Class Teacher</div><div>Parent / Guardian</div><div>Principal</div></div></div>`;
}

export function classResultHtml(o: { school: string; logoUrl: string; examName: string; className: string; year?: string | null; subjects: string[]; rows: (string | number)[][]; summary: [string, string][] }) {
  return `${header(o.school, o.logoUrl, 'Class Result Sheet')}<h2>${esc(o.examName)}</h2>
  <div class="meta"><span><b>Class:</b> ${esc(o.className)}</span>${o.year ? `<span><b>Session:</b> ${esc(o.year)}</span>` : ''}</div>
  <div class="sum">${o.summary.map(([k, v]) => `<div>${esc(k)}<b>${esc(v)}</b></div>`).join('')}</div>
  <table><tr><th>Pos</th><th>Roll</th><th>Student</th>${o.subjects.map((s) => `<th class="n">${esc(s)}</th>`).join('')}<th class="n">Total</th><th class="n">%</th><th>Grade</th><th>Result</th></tr>
  ${o.rows.map((r) => `<tr>${r.map((c, i) => `<td class="${i >= 3 && i < r.length - 2 ? 'n' : ''}${c === 'Pass' ? ' pass' : c === 'Fail' ? ' fail' : ''}">${esc(c)}</td>`).join('')}</tr>`).join('')}</table>
  <div class="sign"><div>Examination In-charge</div><div>Principal</div></div><p class="muted">Generated: ${new Date().toLocaleString('en-GB')}</p>`;
}
