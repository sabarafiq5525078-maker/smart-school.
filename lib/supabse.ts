import { createClient } from '@supabase/supabase-js';

// Production mein localhost jaisa development URL kabhi istemal nahi hota: env variables na hon to saaf error aata hai
// (login page par "Supabase se connect nahi" ka paigham), chupke se galat server se baat nahi hoti.
const dev = process.env.NODE_ENV !== 'production';
export const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || (dev ? 'http://localhost:54321' : 'https://supabase-not-configured.invalid'),
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'missing-anon-key',
  { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } }
);

export const supabaseConfigured = !!process.env.NEXT_PUBLIC_SUPABASE_URL && !!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
