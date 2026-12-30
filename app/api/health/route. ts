import { NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Deploy ke baad check: https://YOUR-SITE/api/health  =>  {"ok":true,"configured":true}
// Koi secret ya key wapas nahi karta; sirf yeh batata hai ke zaroori environment variables set hain ya nahi.
export async function GET() {
  const configured = !!process.env.NEXT_PUBLIC_SUPABASE_URL && !!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY && !!process.env.SUPABASE_SERVICE_ROLE_KEY;
  return NextResponse.json({ ok: true, app: 'smart-school', configured, time: new Date().toISOString() }, { headers: { 'Cache-Control': 'no-store' } });
}
