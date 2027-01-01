'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import AuthShell from '@/components/AuthShell';
import { supabase } from '@/lib/supabase';
import PasswordField from '@/components/PasswordField';
import { checkPassword } from '@/lib/password';
import { secureSignOut } from '@/lib/session';
export default function Reset() {
  const router = useRouter();
  const [ready, setReady] = useState(false); const [pw, setPw] = useState(''); const [err, setErr] = useState(''); const [ok, setOk] = useState(false);
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((ev) => { if (ev === 'PASSWORD_RECOVERY' || ev === 'SIGNED_IN') setReady(true); });
    supabase.auth.getSession().then(({ data }) => data.session && setReady(true));
    return () => data.subscription.unsubscribe();
  }, []);
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setErr('');
    const pr = checkPassword(pw); if (pr.length) return setErr(pr.join(' '));
    const { error } = await supabase.auth.updateUser({ password: pw });
    if (error) return setErr(error.message);
    setOk(true); setTimeout(() => secureSignOut('/login'), 1500);
  }
  return (
    <AuthShell title="Naya password" subtitle={ready ? 'Naya password set karein.' : 'Email wale link se is page par aayein.'}>
      {ok ? <p className="text-emerald-600">Password badal gaya. Tamam purane sessions band kar diye gaye; ab naye password se login karein…</p> : (
        <form onSubmit={submit} className="space-y-4">
          <PasswordField label="New password" value={pw} onChange={setPw} />
          {err && <p className="text-sm text-red-600">{err}</p>}
          <button className="btn btn-primary w-full" disabled={!ready}>Update password</button>
        </form>
      )}
    </AuthShell>
  );
}
