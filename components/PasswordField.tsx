'use client';
import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { checkPassword, generatePassword, passwordScore } from '@/lib/password';

const LABELS = ['Bohat kamzor', 'Kamzor', 'Theek', 'Achha', 'Mazboot'];
const COLORS = ['bg-red-500', 'bg-red-500', 'bg-amber-500', 'bg-emerald-500', 'bg-emerald-600'];

export default function PasswordField({ label, value, onChange, ctx, meter = true, generate = false, name }: { label: string; value: string; onChange: (v: string) => void; ctx?: { email?: string; name?: string }; meter?: boolean; generate?: boolean; name?: string }) {
  const [show, setShow] = useState(false);
  const sc = passwordScore(value); const issues = value ? checkPassword(value, ctx) : [];
  return (
    <div>
      <label className="label">{label}</label>
      <div className="flex gap-2">
        <div className="relative flex-1">
          <input name={name} className="input !pr-10" type={show ? 'text' : 'password'} value={value} onChange={(e) => onChange(e.target.value)} required autoComplete="new-password" />
          <button type="button" aria-label={show ? 'Hide password' : 'Show password'} onClick={() => setShow(!show)} className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-500">{show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button>
        </div>
        {generate && <button type="button" className="btn btn-ghost" onClick={() => { onChange(generatePassword()); setShow(true); }}>Generate</button>}
      </div>
      {meter && value && <div className="mt-1.5"><div className="flex gap-1">{[0, 1, 2, 3].map((i) => <span key={i} className={`h-1.5 flex-1 rounded ${i < sc ? COLORS[sc] : 'bg-slate-200'}`} />)}</div>
        <p className="mt-1 text-xs text-slate-500">{LABELS[sc]}{issues.length ? ` — ${issues[0]}` : ''}</p></div>}
    </div>
  );
}
