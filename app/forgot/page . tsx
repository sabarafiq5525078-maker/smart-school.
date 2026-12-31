'use client';
import { useState } from 'react';
import Link from 'next/link';
import AuthShell from '@/components/AuthShell';
import { supabase } from '@/lib/supabase';
export default function Forgot() {
  const [email, setEmail] = useState(''); const [msg, setMsg] = useState(''); const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true);
    await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset` });
    setBusy(false); setMsg('Agar yeh email registered hai to reset link bhej diya gaya hai.');
  }
  return (
    <AuthShell title="Password reset" subtitle="Apni school email likhein.">
      <form onSubmit={submit} className="space-y-4">
        <input className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="school@email.com" />
        {msg && <p className="text-sm text-emerald-600">{msg}</p>}
        <button className="btn btn-primary w-full" disabled={busy}>Send reset link</button>
        <Link href="/login" className="block text-sm text-royal">Back to login</Link>
      </form>
    </AuthShell>
  );
}
