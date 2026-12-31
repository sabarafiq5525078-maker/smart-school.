// Print / PDF (browser "Save as PDF") aur CSV (Excel me khulta hai) helpers
const esc = (s: any) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));

const CSS = `body{font-family:Arial,sans-serif;color:#0F1B3F;padding:24px}h1{margin:0;font-size:22px}h2{font-size:16px;color:#2563EB}
table{border-collapse:collapse;width:100%;margin-top:12px}td,th{border:1px solid #cbd5e1;padding:6px 8px;font-size:13px;text-align:left}th{background:#EEF3FF}
.box{border:2px solid #2563EB;border-radius:12px;padding:16px;max-width:360px}.row{display:flex;justify-content:space-between;margin:6px 0;font-size:14px}
.cert{border:6px double #2563EB;padding:40px;text-align:center}.muted{color:#64748b;font-size:12px}`;

export function openPrint(title: string, bodyHtml: string) {
  const w = window.open('', '_blank');
  if (!w) { alert('Popup blocked: print ke liye popup allow karein.'); return; }
  w.document.write(`<html><head><title>${esc(title)}</title><style>${CSS}</style></head><body>${bodyHtml}<script>window.onload=()=>setTimeout(()=>window.print(),300)<\/script></body></html>`);
  w.document.close();
}

export function tableHtml(title: string, school: string, headers: string[], rows: any[][]) {
  return `<h1>${esc(school)}</h1><h2>${esc(title)}</h2><div class="muted">Generated: ${new Date().toLocaleString()}</div>
  <table><tr>${headers.map((h) => `<th>${esc(h)}</th>`).join('')}</tr>${rows.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</table>`;
}

export function downloadCSV(name: string, headers: string[], rows: any[][]) {
  const q = (v: any) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csv = '\uFEFF' + [headers, ...rows].map((r) => r.map(q).join(',')).join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  a.download = `${name}.csv`; a.click(); URL.revokeObjectURL(a.href);
}

// Asli Excel mein khulne wali file (.xls, HTML table format) – koi extra library nahi chahiye.
export function downloadExcel(name: string, title: string, headers: string[], rows: any[][]) {
  const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="utf-8"><!--[if gte mso 9]><xml><x:ExcelWorkbook><x:ExcelWorksheets><x:ExcelWorksheet><x:Name>${esc(title).slice(0, 28)}</x:Name></x:ExcelWorksheet></x:ExcelWorksheets></x:ExcelWorkbook></xml><![endif]--></head><body><table border="1"><tr>${headers.map((h) => `<th style="background:#2563EB;color:#fff">${esc(h)}</th>`).join('')}</tr>${rows.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</table></body></html>`;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\uFEFF' + html], { type: 'application/vnd.ms-excel;charset=utf-8' }));
  a.download = `${name}.xls`; a.click(); URL.revokeObjectURL(a.href);
}

export function printDoc(kind: string, row: any, ctx: { school: string; get: (f: string) => string }) {
  const g = (f: string) => esc(ctx.get(f));
  if (kind === 'receipt') {
    return openPrint('Fee Receipt', `<div class="box"><h1>${esc(ctx.school)}</h1><h2>Fee Receipt</h2>
      <div class="row"><b>Receipt No</b><span>${esc(row.receipt_no)}</span></div><div class="row"><b>Student</b><span>${g('student_id')}</span></div>
      <div class="row"><b>Fee</b><span>${g('fee_id')}</span></div><div class="row"><b>Date</b><span>${esc(row.paid_on)}</span></div>
      <div class="row"><b>Method</b><span>${esc(row.method)}</span></div><div class="row"><b>Amount Paid</b><span><b>PKR ${Number(row.amount).toLocaleString()}</b></span></div>
      <p class="muted">Computer generated receipt.</p></div>`);
  }
  if (kind === 'idcard') {
    return openPrint('ID Card', `<div class="box"><h2>${esc(ctx.school)}</h2><h1>${esc(row.full_name)}</h1>
      <div class="row"><b>ID</b><span>${esc(row.student_code)}</span></div><div class="row"><b>Class</b><span>${g('class_id')}</span></div>
      <div class="row"><b>Roll No</b><span>${esc(row.roll_no)}</span></div><div class="row"><b>Father</b><span>${esc(row.father_name)}</span></div>
      <div class="row"><b>Parent Contact</b><span>${esc(row.parent_contact)}</span></div></div>`);
  }
  if (kind === 'certificate') {
    return openPrint('Certificate', `<div class="cert"><h1>${esc(ctx.school)}</h1><h2>Character Certificate</h2>
      <p>This is to certify that <b>${esc(row.full_name)}</b>, son/daughter of <b>${esc(row.father_name)}</b>, is/was a student of
      <b>${g('class_id')}</b> (Student ID ${esc(row.student_code)}) and bears a good moral character.</p>
      <p class="muted">Date: ${new Date().toLocaleDateString()}</p><br/><br/><p>__________________<br/>Principal</p></div>`);
  }
  // profile
  const rows = Object.entries(row).filter(([k]) => !['id', 'school_id', 'photo_path', 'user_id', 'parent_user_id'].includes(k)).map(([k, v]) => `<tr><th>${esc(k.replace(/_/g, ' '))}</th><td>${k === 'class_id' ? g('class_id') : esc(v)}</td></tr>`).join('');
  openPrint('Student Profile', `<h1>${esc(ctx.school)}</h1><h2>Student Profile</h2><table>${rows}</table>`);
}
