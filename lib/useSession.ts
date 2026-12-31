'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

// Homepage ke liye halka session hook. Data hamesha Supabase RLS se filter hota hai (school_id), frontend par bharosa nahi.
export function useSession() {
  const [state, setState] = useState<{ ready: boolean; profile: any; school: any }>({ ready: false, profile: null, school: null });
  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const { data: s } = await supabase.auth.getSession();
        if (!s.session) { if (alive) setState({ ready: true, profile: null, school: null }); return; }
        const { data: p } = await supabase.from('profiles').select('*').eq('id', s.session.user.id).maybeSingle();
        let sc: any = null;
        if (p?.school_id) { const r = await supabase.from('schools').select('*').eq('id', p.school_id).maybeSingle(); sc = r.data; }
        if (alive) setState({ ready: true, profile: p || null, school: sc });
      } catch { if (alive) setState({ ready: true, profile: null, school: null }); }
    };
    load();
    const { data } = supabase.auth.onAuthStateChange(() => { setTimeout(load, 0); }); // callback ke andar seedha supabase call karne se deadlock ho sakta hai
    return () => { alive = false; data.subscription.unsubscribe(); };
  }, []);
  return state;
}
