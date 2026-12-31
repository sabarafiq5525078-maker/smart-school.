'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, Loader2, Pencil, Plus, Printer, Search, Trash2, X } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useApp } from '@/components/AppContext';
import { ADMIN, Field, Mod } from '@/lib/modules';
import { downloadCSV, downloadExcel, printDoc } from '@/lib/print';

const PAGE = 15;

export default function ResourcePage({ mod, fixed, embedded }: { mod: Mod; fixed?: Record<string, any>; embedded?: boolean }) {
  const { profile, school } = useApp();
  const pk = mod.pk || 'id';
  const canWrite = (mod.write || ADMIN).includes(profile?.role);
  const [rows, setRows] = useState<any[]>([]); const [count, setCount] = useState(0); const [page, setPage] = useState(0);
  const [search, setSearch] = useState(''); const [classF, setClassF] = useState('');
  const [loading, setLoading] = useState(true); const [err, setErr] = useState('');
  const [refs, setRefs] = useState<Record<string, { value: string; label: string }[]>>({});
  const [form, setForm] = useState<any | null>(null); const [saving, setSaving] = useState(false); const [formErr, setFormErr] = useState('');
  const [classes, setClasses] = useState<any[]>([]);

  // Homepage ke "Student Registration" card se aaye to add form foran khul jaye
  useEffect(() => { if (!embedded && canWrite && new URLSearchParams(window.location.search).get('new') === '1') setForm({}); }, [embedded, canWrite]);

  const textFields = useMemo(() => mod.fields.filter((f) => !f.readOnly && (!f.type || ['text', 'email', 'tel'].includes(f.type))).map((f) => f.name), [mod]);

  // reference dropdown options
  useEffect(() => {
    (async () => {
      const out: any = {};
      for (const f of mod.fields.filter((x) => x.type === 'ref' && x.ref)) {
        const r = f.ref!;
        let q: any = supabase.from(r.table).select(`id,${r.label}`).limit(1000);
        if (r.filter) for (const k in r.filter) q = q.eq(k, r.filter[k]);
        if (r.byClass && fixed?.class_id) q = q.eq('class_id', fixed.class_id);
        const { data } = await q;
        out[f.name] = (data || []).map((d: any) => ({ value: d.id, label: d[r.label] }));
      }
      setRefs(out);
      if (mod.classFilter && !fixed) { const { data } = await supabase.from('classes').select('id,name,section').order('sort_order'); setClasses(data || []); }
    })();
  }, [mod, fixed]);

  const labelOf = useCallback((f: Field, v: any) => (f.type === 'ref' ? refs[f.name]?.find((o) => o.value === v)?.label ?? '' : v), [refs]);

  const buildQuery = useCallback((q: any) => {
    if (fixed) for (const k in fixed) q = q.eq(k, fixed[k]);
    if (classF) q = q.eq('class_id', classF);
    const s = search.replace(/[,()%*]/g, ' ').trim();
    if (s && textFields.length) q = q.or(textFields.map((f) => `${f}.ilike.%${s}%`).join(','));
    return q.order(mod.order || 'created_at', { ascending: mod.asc ?? false });
  }, [fixed, classF, search, textFields, mod]);

  const load = useCallback(async () => {
    setLoading(true); setErr('');
    const { data, error, count } = await buildQuery(supabase.from(mod.table).select('*', { count: 'exact' })).range(page * PAGE, page * PAGE + PAGE - 1);
    if (error) setErr(error.message); else { setRows(data || []); setCount(count || 0); }
    setLoading(false);
  }, [buildQuery, mod.table, page]);
  useEffect(() => { const t = setTimeout(load, 200); return () => clearTimeout(t); }, [load]);
  useEffect(() => setPage(0), [search, classF]);

  const visible = mod.fields.filter((f) => !f.hideInTable && f.type !== 'file');
  const formFields = mod.fields.filter((f) => !f.readOnly && !(fixed && f.name in fixed));

  async function upload(f: Field, file: File) {
    if (file.size > 5 * 1024 * 1024) return setFormErr('File 5MB se choti honi chahiye.');
    const path = `${profile.school_id}/${mod.table}/${Date.now()}-${file.name.replace(/[^\w.\-]/g, '_')}`;
    const { error } = await supabase.storage.from('school-files').upload(path, file);
    if (error) return setFormErr(error.message);
    setForm((p: any) => ({ ...p, [f.name]: path }));
  }
  async function openFile(path: string) {
    const { data } = await supabase.storage.from('school-files').createSignedUrl(path, 60);
    if (data?.signedUrl) window.open(data.signedUrl, '_blank');
  }

  async function save(e: React.FormEvent) {
    e.preventDefault(); setFormErr(''); setSaving(true);
    const payload: any = {}; const isEdit = !!form.__edit;
    for (const f of formFields) {
      let v = form[f.name];
      if (v === '' || v === undefined) v = null;
      if (v !== null && f.type === 'number') v = Number(v);
      if (f.type === 'checkbox') v = !!v;
      if (v === null && !isEdit) continue; // DB defaults
      payload[f.name] = v;
    }
    if (fixed) for (const k in fixed) if (mod.fields.some((f) => f.name === k)) payload[k] = fixed[k];
    const res = isEdit ? await supabase.from(mod.table).update(payload).eq(pk, form[pk]) : await supabase.from(mod.table).insert(payload);
    setSaving(false);
    if (res.error) {
      const m = res.error.message;
      return setFormErr((typeof navigator !== 'undefined' && navigator.onLine === false) || m.includes('Failed to fetch') ? 'Internet nahi hai – data server par save NAHI hua. Internet wapas aane par dobara koshish karein.' : m.includes('duplicate key') ? 'Yeh record pehle se mojood hai (duplicate).' : m.includes('row-level security') ? 'Aap ko is action ki ijazat nahi.' : m);
    }
    setForm(null); load();
  }
  async function remove(r: any) {
    if (!window.confirm('Kya aap waqai yeh record delete karna chahte hain?')) return;
    const { error } = await supabase.from(mod.table).delete().eq(pk, r[pk]);
    if (error) alert(error.message); else load();
  }
  async function exportCSV() {
    const { data, error } = await buildQuery(supabase.from(mod.table).select('*')).limit(5000);
    if (error) return alert(error.message);
    const cols = mod.fields.filter((f) => f.type !== 'file');
    downloadCSV(mod.key, cols.map((f) => f.label), (data || []).map((r: any) => cols.map((f) => labelOf(f, r[f.name]))));
  }
  async function exportXLS() {
    const { data, error } = await buildQuery(supabase.from(mod.table).select('*')).limit(5000);
    if (error) return alert(error.message);
    const cols = mod.fields.filter((f) => f.type !== 'file');
    downloadExcel(mod.key, mod.title, cols.map((f) => f.label), (data || []).map((r: any) => cols.map((f) => labelOf(f, r[f.name]))));
  }
  const ctx = (r: any) => ({ school: school?.name || '', get: (name: string) => String(labelOf(mod.fields.find((f) => f.name === name) || ({ name, type: 'ref' } as any), r[name]) ?? '') });

  const cell = (f: Field, r: any) => {
    const v = r[f.name];
    if (f.type === 'ref') return labelOf(f, v) || '—';
    if (f.type === 'checkbox') return v ? 'Yes' : 'No';
    if (f.type === 'number' && v != null) return Number(v).toLocaleString();
    return v ?? '—';
  };

  return (
    <div className="space-y-4">
      {!embedded && <div><h1 className="text-2xl font-extrabold text-navy">{mod.title}</h1>{mod.desc && <p className="text-sm text-slate-500">{mod.desc}</p>}</div>}
      <div className="no-print flex flex-wrap items-center gap-2">
        <div className="relative min-w-[180px] flex-1 sm:max-w-xs"><Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" /><input className="input !pl-9" placeholder="Search…" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
        {mod.classFilter && !fixed && <select className="input !w-auto" value={classF} onChange={(e) => setClassF(e.target.value)}><option value="">All classes</option>{classes.map((c) => <option key={c.id} value={c.id}>{c.name} {c.section}</option>)}</select>}
        <button className="btn btn-ghost" onClick={exportXLS} title="Excel file download"><Download className="h-4 w-4" /> Excel</button>
        <button className="btn btn-ghost" onClick={exportCSV} title="CSV download"><Download className="h-4 w-4" /> CSV</button>
        <button className="btn btn-ghost no-print" onClick={() => window.print()} title="Print ya Save as PDF"><Printer className="h-4 w-4" /> PDF / Print</button>
        {canWrite && <button className="btn btn-primary" onClick={() => setForm({})}><Plus className="h-4 w-4" /> Add</button>}
      </div>

      <div className="card overflow-hidden !p-0">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead><tr>{visible.map((f) => <th key={f.name} className="th">{f.label}</th>)}<th className="th no-print">Actions</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? <tr><td colSpan={visible.length + 1} className="py-12 text-center"><Loader2 className="mx-auto h-6 w-6 animate-spin text-royal" /></td></tr>
                : err ? <tr><td colSpan={visible.length + 1} className="p-6 text-sm text-red-600">{err}</td></tr>
                : rows.length === 0 ? <tr><td colSpan={visible.length + 1} className="py-12 text-center text-sm text-slate-500">Abhi koi record nahi.{canWrite && ' "Add" dabayein aur pehla record banayein.'}</td></tr>
                : rows.map((r) => (
                  <tr key={r[pk]} className="hover:bg-slate-50">
                    {visible.map((f) => <td key={f.name} className={`td ${f.type === 'number' ? 'text-right' : ''}`}>{cell(f, r)}</td>)}
                    <td className="td no-print"><div className="flex gap-1.5">
                      {mod.print?.map((k) => <button key={k} title={`Print ${k}`} className="btn btn-ghost !px-2 !py-1.5 !text-xs" onClick={() => printDoc(k, r, ctx(r))}><Printer className="h-3.5 w-3.5" />{k === 'profile' ? '' : k}</button>)}
                      {mod.fields.filter((f) => f.type === 'file' && r[f.name]).map((f) => <button key={f.name} className="btn btn-ghost !px-2 !py-1.5 !text-xs" onClick={() => openFile(r[f.name])}>View file</button>)}
                      {canWrite && <><button title="Edit" className="btn btn-ghost !px-2 !py-1.5" onClick={() => setForm({ ...r, __edit: true })}><Pencil className="h-3.5 w-3.5" /></button>
                        <button title="Delete" className="btn btn-danger !px-2 !py-1.5" onClick={() => remove(r)}><Trash2 className="h-3.5 w-3.5" /></button></>}
                    </div></td>
                  </tr>))}
            </tbody>
          </table>
        </div>
        <div className="no-print flex items-center justify-between border-t border-slate-100 px-4 py-3 text-sm text-slate-500">
          <span>{count} records</span>
          <div className="flex gap-2"><button className="btn btn-ghost !py-1.5" disabled={page === 0} onClick={() => setPage(page - 1)}>Prev</button><button className="btn btn-ghost !py-1.5" disabled={(page + 1) * PAGE >= count} onClick={() => setPage(page + 1)}>Next</button></div>
        </div>
      </div>

      {form && (
        <div className="pop-in fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-navy-900/60 p-4" onClick={() => setForm(null)}>
          <form onSubmit={save} onClick={(e) => e.stopPropagation()} className="card my-8 w-full max-w-2xl">
            <div className="mb-4 flex items-center justify-between"><h2 className="text-lg font-bold text-navy">{form.__edit ? 'Edit' : 'Add'} {mod.title}</h2><button type="button" onClick={() => setForm(null)}><X /></button></div>
            <div className="grid gap-4 sm:grid-cols-2">
              {formFields.map((f) => {
                const v = form[f.name] ?? ''; const set = (x: any) => setForm({ ...form, [f.name]: x });
                const wide = f.type === 'textarea' ? 'sm:col-span-2' : '';
                return (
                  <div key={f.name} className={wide}>
                    <label className="label">{f.label}{f.required && ' *'}</label>
                    {f.type === 'textarea' ? <textarea className="input" rows={3} value={v} onChange={(e) => set(e.target.value)} required={f.required} />
                      : f.type === 'select' ? <select className="input" value={v} onChange={(e) => set(e.target.value)} required={f.required}><option value="">—</option>{f.options!.map((o) => <option key={o}>{o}</option>)}</select>
                      : f.type === 'ref' ? <select className="input" value={v} onChange={(e) => set(e.target.value)} required={f.required}><option value="">—</option>{(refs[f.name] || []).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
                      : f.type === 'checkbox' ? <input type="checkbox" className="h-5 w-5" checked={!!form[f.name]} onChange={(e) => set(e.target.checked)} />
                      : f.type === 'file' ? <div><input type="file" className="text-sm" onChange={(e) => e.target.files?.[0] && upload(f, e.target.files[0])} />{v && <p className="mt-1 text-xs text-emerald-600">File uploaded</p>}</div>
                      : <input className="input" type={f.type || 'text'} step={f.type === 'number' ? 'any' : undefined} value={v} onChange={(e) => set(e.target.value)} required={f.required} />}
                  </div>
                );
              })}
            </div>
            {formErr && <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-600">{formErr}</p>}
            <div className="mt-6 flex justify-end gap-2"><button type="button" className="btn btn-ghost" onClick={() => setForm(null)}>Cancel</button><button className="btn btn-primary" disabled={saving}>{saving ? 'Saving…' : 'Save'}</button></div>
          </form>
        </div>
      )}
    </div>
  );
}
