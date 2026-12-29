'use client';
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import type { Overview } from '@/lib/registration';

/** School + classes + student counts for the logged-in school, from the registration_overview() database function. */
export function useOverview() {
  const [data, setData] = useState<Overview | null>(null);
  const [error, setError] = useState(''); const [loading, setLoading] = useState(true);
  const reload = useCallback(async () => {
    const { data: d, error: e } = await supabase.rpc('registration_overview');
    if (e) setError(/Could not find the function|schema cache/i.test(e.message) ? 'Registration is not set up yet: run supabase/migrations/005_registration_flow.sql in Supabase.' : e.message);
    else { setError(''); setData(d as Overview); }
    setLoading(false);
  }, []);
  useEffect(() => { reload(); }, [reload]);
  return { data, error, loading, reload };
}

/** Logo URL for a school's logo_path (public school-logos bucket or the older private school-files path). */
export { resolveLogoUrl as signedUrl } from '@/lib/logo';
