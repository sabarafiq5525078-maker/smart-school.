import { createClient } from '@supabase/supabase-js';
const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

// Client jo user ke apne JWT se chalta hai => database RLS har query par lagu rehti hai.
export function userClient(token: string) {
  return createClient(URL_, ANON, { global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false } });
}
// Service role: sirf server par, sirf /api/users me use hota hai.
export function adminClient() {
  return createClient(URL_, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
}
// Chhota in-memory rate limiter (serverless me best-effort).
const hits = new Map<string, number[]>();
export function rateLimited(key: string, max: number, windowMs: number) {
  const now = Date.now(); const arr = (hits.get(key) || []).filter((t) => now - t < windowMs);
  arr.push(now); hits.set(key, arr); return arr.length > max;
}
export const bearer = (req: Request) => (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
// Client IP (Netlify sets x-nf-client-connection-ip; it cannot be spoofed by the visitor there).
export const clientIp = (req: Request) =>
  (req.headers.get('x-nf-client-connection-ip') || (req.headers.get('x-forwarded-for') || '').split(',')[0] || 'unknown').trim().slice(0, 64);
// Supabase client with the public (anon) key – used only to verify a password server-side.
export function anonClient() { return createClient(URL_, ANON, { auth: { persistSession: false, autoRefreshToken: false } }); }
