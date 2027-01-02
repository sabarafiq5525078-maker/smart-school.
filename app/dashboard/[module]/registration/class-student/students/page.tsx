'use client';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Building2, CheckCircle2, Loader2, UserPlus } from 'lucide-react';
import { useApp } from '@/components/AppContext';
import { FormField, PhotoPicker, StepThread } from '@/components/registration/ui';
import { supabase } from '@/lib/supabase';
import { signedUrl, useOverview } from '@/lib/useOverview';
import { PHOTO_MAX_BYTES, classLabel, fieldForDbError, stepStates, validateStudentFields } from '@/lib/registration';
import { ADMIN } from '@/lib/modules';

const localToday = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const blank = () => ({ full_name: '', father_name: '', dob: '', gender: '', admission_no: '', parent_contact: '', parent_email: '', address: '', admission_date: localToday(), previous_school: '' });

export default function RegisterStudents() {
  const { profile } = useApp();
  const { data, error, loading, reload } = useOverview();
  const [className, setClassName] = useState(''); const [classId, setClassId] = useState('');
  const [f, setF] = useState(blank()); const [photo, setPhoto] = useState<File | null>(null);
  const [errs, setErrs] = useState<Record<string, string>>({}); const [top, setTop] = useState(''); const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState<null | { name: string; code: string; roll: string; where: string; warn?: string }>(null);
  const [logo, setLogo] = useState(''); const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => { signedUrl(data?.school.logo_path).then(setLogo); }, [data?.school.logo_path]);

  const names = useMemo(() => Array.from(new Set((data?.classes || []).map((c) => c.name))), [data]);
  const sections = useMemo(() => (data?.classes || []).filter((c) => c.name === className), [data, className]);
  const cls = data?.classes.find((c) => c.id === classId);
  const full = !!cls && cls.capacity != null && cls.students >= cls.capacity;
  const set = (k: keyof ReturnType<typeof blank>) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => { setF({ ...f, [k]: e.target.value }); if (errs[k]) setErrs({ ...errs, [k]: '' }); };

  if (profile && !ADMIN.includes(profile.role)) return <div className="card">Only the School Owner, Administrator or Principal can register students.</div>;
  const st = stepStates(data);

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setTop(''); if (!cls || !data) return;
    const v = validateStudentFields(f, localToday()); const er = { ...v.errors }; if (!photo) er.photo = 'Please upload the student profile picture.';
    setErrs(er); if (Object.keys(er).length) { setTop('Please fix the highlighted fields.'); const k = Object.keys(er)[0]; setTimeout(() => (formRef.current?.querySelector(`[data-field="${k}"] input, [data-field="${k}"] textarea, [data-field="${k}"] button`) as HTMLElement | null)?.focus(), 30); return; }
    setBusy(true);
    const c = v.clean;
    const { data: r, error: ex } = await supabase.rpc('register_student', { p_class: cls.id, p_full_name: c.full_name, p_father_name: c.father_name, p_dob: c.dob, p_gender: c.gender, p_admission_no: c.admission_no,
      p_parent_contact: c.parent_contact, p_parent_email: c.parent_email, p_address: c.address, p_admission_date: c.admission_date, p_previous_school: c.previous_school || null });
    if (ex) { setBusy(false); const k = fieldForDbError(ex.message); if (k) setErrs({ [k]: ex.message }); setTop(ex.message); return; }
    const row = r as { id: string; student_code: string; roll_no: string };
    // Student is saved. Now the picture goes into this school's own folder and is linked to the student.
    let warn = '';
    const ext = photo!.type === 'image/png' ? 'png' : photo!.type === 'image/webp' ? 'webp' : 'jpg';
    const path = `${data.school.id}/students/${row.id}-${Date.now()}.${ext}`;
    const up = await supabase.storage.from('school-files').upload(path, photo!, { contentType: photo!.type, upsert: false });
    if (up.error) warn = `The student was saved, but the picture could not be uploaded (${up.error.message}). Add it later from the Students page.`;
    else { const { error: ue } = await supabase.from('students').update({ photo_path: path }).eq('id', row.id); if (ue) warn = `The student was saved, but the picture could not be linked (${ue.message}).`; }
    setSaved({ name: c.full_name, code: row.student_code, roll: row.roll_no, where: classLabel(cls), warn });
    setF(blank()); setPhoto(null); setErrs({}); setBusy(false); reload();
  }

  return (
    <div className="space-y-6">
      <header><p className="text-xs font-bold uppercase tracking-[.18em] text-gold-deep">Step 3 of 3</p>
        <h1 className="font-display text-2xl font-bold text-navy sm:text-3xl">Register Your Students</h1>
        <p className="text-sm text-slate-600">Choose the school, class and section first. The student is saved only into that class.</p></header>
      {data && <div className="card"><StepThread percent={st.percent} steps={[{ label: 'Register School', hint: 'Completed', state: st.school }, { label: 'Register Class', hint: `${data.classes.length} registered`, state: st.klass }, { label: 'Register Students', hint: `${data.students_total} registered`, state: st.students }]} /></div>}
      {error && <div role="alert" className="card border-red-400/50 text-sm text-red-600">{error}</div>}
      {loading && <div className="h-40 animate-pulse rounded-2xl bg-slate-100" />}
      {data && data.classes.length === 0 && <div className="card text-center"><p className="text-sm text-slate-600">You need at least one class before registering students.</p><Link href="/dashboard/registration/class" className="btn btn-primary mt-4">Register Your Class<ArrowRight className="h-4 w-4" /></Link></div>}

      {data && data.classes.length > 0 && (
        <section className="card" aria-labelledby="where-h">
          <h2 id="where-h" className="font-display text-xl font-bold text-navy">Where is the student joining?</h2>
          <div className="mt-4 grid gap-4 md:grid-cols-3">
            <FormField id="sel-school" label="1. School" required hint="Your school (locked for security).">
              <div id="sel-school" className="flex items-center gap-3 rounded-xl border border-gold/50 bg-[rgb(var(--field))] px-3 py-2.5">{logo ? <img src={logo} alt="" className="h-9 w-9 rounded-lg object-cover" /> : <Building2 className="h-6 w-6 text-gold" />}<span className="truncate text-sm font-semibold text-ivory">{data.school.name}</span></div></FormField>
            <FormField id="sel-class" label="2. Class" required><select id="sel-class" className="input" value={className} onChange={(e) => { setClassName(e.target.value); setClassId(''); setSaved(null); }}><option value="">Select class…</option>{names.map((n) => <option key={n}>{n}</option>)}</select></FormField>
            <FormField id="sel-section" label="3. Section" required hint={cls ? (cls.capacity != null ? `${cls.students} of ${cls.capacity} seats used${full ? ' – this class is full' : ''}` : `${cls.students} students`) : undefined}>
              <select id="sel-section" className="input" disabled={!className} value={classId} onChange={(e) => { setClassId(e.target.value); setSaved(null); setTop(''); }}><option value="">{className ? 'Select section…' : 'Choose a class first'}</option>
                {sections.map((c) => <option key={c.id} value={c.id}>{c.section || '—'}{c.class_teacher_name ? ` · ${c.class_teacher_name}` : ''}</option>)}</select></FormField>
          </div>
        </section>
      )}

      {saved && (
        <div role="status" className="reg-success card !border-gold/70">
          <div className="flex items-start gap-3"><CheckCircle2 className="mt-0.5 h-7 w-7 shrink-0 text-gold" /><div className="text-sm">
            <p className="font-display text-lg font-bold text-navy">{saved.name} is registered</p>
            <p className="text-slate-600">{saved.where} · Student ID <b className="text-ivory">{saved.code}</b> · Roll no. <b className="text-ivory">{saved.roll}</b></p>
            {saved.warn && <p className="mt-2 font-medium text-amber-600">{saved.warn}</p>}</div></div>
        </div>
      )}

      {cls && (
        <form ref={formRef} onSubmit={submit} noValidate className="reg-reveal card grid gap-4 sm:grid-cols-2" aria-label="Student registration form">
          <h2 className="font-display text-xl font-bold text-navy sm:col-span-2">Student details — {classLabel(cls)}</h2>
          {full && <p role="alert" className="rounded-xl border border-red-400/50 bg-red-500/10 px-3 py-2 text-sm font-medium text-red-600 sm:col-span-2">{classLabel(cls)} is full ({cls.capacity} seats). Pick another section or raise the capacity in Classes.</p>}
          <FormField id="full_name" label="Student Full Name" required error={errs.full_name}><input id="full_name" className="input" value={f.full_name} onChange={set('full_name')} maxLength={120} /></FormField>
          <FormField id="father_name" label="Father's Name" required error={errs.father_name}><input id="father_name" className="input" value={f.father_name} onChange={set('father_name')} maxLength={120} /></FormField>
          <div className="sm:col-span-2" data-field="photo"><span className="label">Student Profile Picture <span className="text-gold">*</span></span>
            <PhotoPicker id="photo" file={photo} maxBytes={PHOTO_MAX_BYTES} shape="round" label="Choose student picture" error={errs.photo} onChange={(file, err) => { setPhoto(file); setErrs({ ...errs, photo: err || '' }); }} />
            {errs.photo && <p role="alert" className="mt-1 text-xs font-medium text-red-600">{errs.photo}</p>}</div>
          <FormField id="dob" label="Date of Birth" required error={errs.dob}><input id="dob" type="date" className="input" value={f.dob} max={localToday()} onChange={set('dob')} /></FormField>
          <FormField id="gender" label="Gender" required error={errs.gender}>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Gender">{['Male', 'Female', 'Other'].map((g) => <button type="button" role="radio" aria-checked={f.gender === g} key={g} onClick={() => { setF({ ...f, gender: g }); setErrs({ ...errs, gender: '' }); }}
              className={`min-h-[44px] flex-1 rounded-xl border px-4 text-sm font-semibold transition ${f.gender === g ? 'border-gold bg-gold text-cream' : 'border-mint-200 text-slate-700 hover:border-gold'}`}>{g}</button>)}</div></FormField>
          <FormField id="admission_no" label="Admission Number" required error={errs.admission_no} hint="Must be unique inside your school."><input id="admission_no" className="input" value={f.admission_no} onChange={set('admission_no')} maxLength={40} /></FormField>
          <FormField id="admission_date" label="Admission Date" required error={errs.admission_date}><input id="admission_date" type="date" className="input" value={f.admission_date} onChange={set('admission_date')} /></FormField>
          <FormField id="class_ro" label="Class"><input id="class_ro" className="input opacity-80" value={cls.name} readOnly aria-readonly /></FormField>
          <FormField id="section_ro" label="Section"><input id="section_ro" className="input opacity-80" value={cls.section} readOnly aria-readonly /></FormField>
          <FormField id="parent_contact" label="Parent Contact Number" required error={errs.parent_contact}><input id="parent_contact" type="tel" inputMode="tel" className="input" value={f.parent_contact} onChange={set('parent_contact')} placeholder="0300-1234567" /></FormField>
          <FormField id="parent_email" label="Parent Email" required error={errs.parent_email}><input id="parent_email" type="email" inputMode="email" className="input" value={f.parent_email} onChange={set('parent_email')} /></FormField>
          <FormField id="address" label="Home Address" required error={errs.address} className="sm:col-span-2"><textarea id="address" rows={2} className="input" value={f.address} onChange={set('address')} maxLength={300} /></FormField>
          <FormField id="previous_school" label="Previous School" error={errs.previous_school} hint="Optional." className="sm:col-span-2"><input id="previous_school" className="input" value={f.previous_school} onChange={set('previous_school')} maxLength={150} /></FormField>
          {top && <p role="alert" className="rounded-xl border border-red-400/50 bg-red-500/10 px-3 py-2 text-sm font-medium text-red-600 sm:col-span-2">{top}</p>}
          <button className="btn btn-primary sm:col-span-2" disabled={busy || full}>{busy ? <><Loader2 className="h-4 w-4 animate-spin" />Saving student…</> : <><UserPlus className="h-4 w-4" />Register Student</>}</button>
        </form>
      )}
    </div>
  );
}
