'use client';
// School logo: naye logo public bucket 'school-logos' mein (login page par bhi dikhte hain), purane logo private 'school-files' mein.
// schools.logo_path: "pub:<SCHOOL_CODE>/logo-<time>.png" (naya) ya "<school_id>/logo/logo-<time>" (purana).
import { supabase } from '@/lib/supabase';

export const LOGO_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
export const LOGO_MAX = 2 * 1024 * 1024;
export const isPublicLogo = (p?: string | null) => !!p && p.startsWith('pub:');

export function publicLogoUrl(p: string) {
  return supabase.storage.from('school-logos').getPublicUrl(p.slice(4)).data.publicUrl;
}
export async function resolveLogoUrl(p?: string | null): Promise<string> {
  if (!p) return '';
  if (isPublicLogo(p)) return publicLogoUrl(p);
  const { data } = await supabase.storage.from('school-files').createSignedUrl(p, 3600);
  return data?.signedUrl || '';
}
export async function removeLogoFile(p?: string | null) {
  if (!p) return;
  if (isPublicLogo(p)) await supabase.storage.from('school-logos').remove([p.slice(4)]);
  else await supabase.storage.from('school-files').remove([p]);
}
// File + dimensions check (browser mein): blurry/distorted logo se bachne ke liye kam az kam 128px
export function checkLogoFile(f: File): Promise<string | null> {
  if (!LOGO_TYPES.includes(f.type)) return Promise.resolve('Sirf PNG, JPG ya WEBP logo upload karein (SVG allowed nahi).');
  if (f.size > LOGO_MAX) return Promise.resolve('Logo 2MB se choti honi chahiye.');
  return new Promise((res) => {
    const img = new Image(); const url = URL.createObjectURL(f);
    img.onload = () => { URL.revokeObjectURL(url); res(img.naturalWidth < 128 || img.naturalHeight < 128 ? 'Logo bohat chhota hai (kam az kam 128x128 pixel). Saaf/clear logo dein.' : null); };
    img.onerror = () => { URL.revokeObjectURL(url); res('Yeh file image ke tor par nahi khul saki.'); };
    img.src = url;
  });
}
export async function uploadSchoolLogo(schoolCode: string, f: File): Promise<string> {
  const ext = f.type === 'image/png' ? 'png' : f.type === 'image/webp' ? 'webp' : 'jpg';
  const key = `${schoolCode}/logo-${Date.now()}.${ext}`;
  const { error } = await supabase.storage.from('school-logos').upload(key, f, { contentType: f.type, upsert: false, cacheControl: '31536000' });
  if (error) throw new Error(error.message);
  return `pub:${key}`;
}
