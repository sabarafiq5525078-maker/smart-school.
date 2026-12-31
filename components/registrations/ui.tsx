'use client';
import { useEffect, useRef, useState } from 'react';
import { Check, ImagePlus, Lock } from 'lucide-react';
import type { StepState } from '@/lib/registration';
import { IMAGE_TYPES } from '@/lib/registration';

/** Label + control + inline error/hint. The control gets the id so the label and error are announced together. */
export function FormField({ id, label, required, error, hint, children, className = '' }: { id: string; label: string; required?: boolean; error?: string; hint?: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={className} data-field={id}>
      <label htmlFor={id} className="label">{label}{required && <span className="text-gold"> *</span>}</label>
      {children}
      {error ? <p id={`${id}-err`} role="alert" className="mt-1 text-xs font-medium text-red-600">{error}</p> : hint ? <p className="mt-1 text-xs text-slate-500">{hint}</p> : null}
    </div>
  );
}

/** Image picker with preview. Validates type and size in the browser; the server checks again. */
export function PhotoPicker({ id, file, onChange, maxBytes, shape = 'square', label, error }: { id: string; file: File | null; onChange: (f: File | null, err?: string) => void; maxBytes: number; shape?: 'square' | 'round'; label: string; error?: string }) {
  const [url, setUrl] = useState('');
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { if (!file) { setUrl(''); return; } const u = URL.createObjectURL(file); setUrl(u); return () => URL.revokeObjectURL(u); }, [file]);
  const pick = (f?: File) => {
    if (!f) return;
    if (!IMAGE_TYPES.includes(f.type)) return onChange(null, 'Use a PNG, JPG or WebP image.');
    if (f.size > maxBytes) return onChange(null, `The image must be ${Math.round(maxBytes / 1048576)} MB or smaller.`);
    onChange(f);
  };
  return (
    <div className="flex items-center gap-4">
      <button type="button" onClick={() => ref.current?.click()} aria-label={label}
        className={`grid h-24 w-24 shrink-0 place-items-center overflow-hidden border-2 border-dashed border-gold/60 bg-[rgb(var(--field))] text-gold transition hover:border-gold hover:bg-gold/10 ${shape === 'round' ? 'rounded-full' : 'rounded-2xl'} ${error ? '!border-red-400' : ''}`}>
        {url ? <img src={url} alt="" className="h-full w-full object-cover" /> : <ImagePlus className="h-7 w-7" />}
      </button>
      <div className="min-w-0 text-sm">
        <input ref={ref} id={id} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ''; }} />
        <button type="button" className="btn btn-ghost !min-h-[40px] !py-2" onClick={() => ref.current?.click()}>{file ? 'Change image' : 'Choose image'}</button>
        <p className="mt-1.5 truncate text-xs text-slate-500">{file ? file.name : 'PNG, JPG or WebP, up to 2 MB'}</p>
      </div>
    </div>
  );
}

const NODE: Record<StepState, string> = {
  done: 'border-gold bg-gradient-to-br from-gold-soft to-gold text-cream',
  current: 'border-gold bg-[rgb(var(--field))] text-gold reg-pulse',
  locked: 'border-mint-200 bg-[rgb(var(--field))] text-slate-400',
};

/** The three-step thread: a gold line that fills as steps are completed. */
export function StepThread({ steps, percent }: { steps: { label: string; hint: string; state: StepState }[]; percent: number }) {
  const filled = steps.filter((s) => s.state === 'done').length;
  const width = steps.length > 1 ? Math.min(100, (Math.max(0, filled - 1 + (steps[filled]?.state === 'current' ? 0.5 : 0)) / (steps.length - 1)) * 100) : 0;
  return (
    <div role="group" aria-label={`Registration progress: ${percent}% complete`}>
      <div className="relative mx-auto grid max-w-3xl grid-cols-3">
        <span className="absolute left-[16.6%] right-[16.6%] top-5 h-[3px] rounded-full bg-mint-200/70" aria-hidden />
        <span className="reg-thread absolute left-[16.6%] top-5 h-[3px] rounded-full" style={{ width: `${width * 0.668}%` }} aria-hidden />
        {steps.map((s, i) => (
          <div key={s.label} className="relative flex flex-col items-center px-1 text-center" aria-current={s.state === 'current' ? 'step' : undefined}>
            <span className={`grid h-10 w-10 place-items-center rounded-full border-2 text-sm font-extrabold shadow-lg ${NODE[s.state]}`}>
              {s.state === 'done' ? <Check className="h-5 w-5" strokeWidth={3} /> : s.state === 'locked' ? <Lock className="h-4 w-4" /> : i + 1}
            </span>
            <span className={`mt-2 text-xs font-bold sm:text-sm ${s.state === 'locked' ? 'text-slate-500' : 'text-navy'}`}>{s.label}</span>
            <span className="hidden text-[11px] text-slate-500 sm:block">{s.hint}</span>
          </div>
        ))}
      </div>
      <div className="mx-auto mt-5 max-w-3xl">
        <div className="mb-1 flex justify-between text-xs font-semibold text-slate-600"><span>Registration progress</span><span className="text-gold-deep">{percent}% complete</span></div>
        <div className="h-2.5 overflow-hidden rounded-full bg-[rgb(var(--field))] ring-1 ring-mint-200/60" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}>
          <div className="reg-fill h-full rounded-full" style={{ width: `${percent}%` }} />
        </div>
      </div>
    </div>
  );
}

/** Seats used / capacity bar */
export function SeatBar({ used, capacity }: { used: number; capacity: number | null }) {
  if (!capacity) return <span className="text-xs text-slate-500">{used} students · no limit set</span>;
  const pct = Math.min(100, Math.round((used / capacity) * 100)); const full = used >= capacity;
  return (
    <div className="min-w-[110px]">
      <div className="flex justify-between text-xs"><span className={full ? 'font-bold text-red-600' : 'text-slate-600'}>{used} / {capacity}</span><span className="text-slate-500">{full ? 'Full' : `${capacity - used} free`}</span></div>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[rgb(var(--field))]"><div className={`h-full rounded-full ${full ? 'bg-red-500' : pct > 80 ? 'bg-amber-500' : 'bg-gradient-to-r from-royal to-gold'}`} style={{ width: `${pct}%` }} /></div>
    </div>
  );
}
