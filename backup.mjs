// Per-school logical backup. Har school ka alag folder; ek school ka backup doosre ko kabhi overwrite nahi karta.
//   SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node scripts/backup.mjs [--out backups] [--school SS-XXXXXX]
// Output: <out>/<SCHOOL_CODE>/<YYYY-MM-DDTHH-MM-SSZ>/{<table>.json, manifest.json}  (manifest mein row counts + sha256)
// SERVICE ROLE KEY SECRET hai: sirf apne computer/GitHub Secrets mein rakhein. Backup files mein students ka private data hota hai - encrypt karke rakhein.
import { createClient } from '@supabase/supabase-js';
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { TABLES } from './tables.mjs';

const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env;
if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) { console.error('SUPABASE_URL aur SUPABASE_SERVICE_ROLE_KEY set karein.'); process.exit(1); }
const arg = (n) => { const i = process.argv.indexOf(n); return i > -1 ? process.argv[i + 1] : null; };
const out = arg('--out') || 'backups'; const only = arg('--school');
const db = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19) + 'Z';

let q = db.from('schools').select('id, school_code, name'); if (only) q = q.eq('school_code', only);
const { data: schools, error } = await q; if (error) { console.error(error.message); process.exit(1); }
let bad = 0;
for (const s of schools) {
  const dir = join(out, s.school_code, stamp); mkdirSync(dir, { recursive: true });
  const manifest = { school_id: s.id, school_code: s.school_code, school_name: s.name, created_at: new Date().toISOString(), tables: {} };
  for (const t of TABLES) {
    const rows = []; let from = 0;
    for (;;) {
      const r = await db.from(t).select('*').eq('school_id', s.id).order('id').range(from, from + 999);
      if (r.error) { manifest.tables[t] = { error: r.error.message }; bad++; break; }
      rows.push(...r.data); if (r.data.length < 1000) break; from += 1000;
    }
    if (manifest.tables[t]) continue;
    const body = JSON.stringify(rows); writeFileSync(join(dir, `${t}.json`), body);
    manifest.tables[t] = { rows: rows.length, sha256: createHash('sha256').update(body).digest('hex') };
  }
  const { data: profs } = await db.from('profiles').select('id, full_name, role, created_at').eq('school_id', s.id);
  writeFileSync(join(dir, 'profiles.json'), JSON.stringify(profs || [])); manifest.tables.profiles = { rows: (profs || []).length, note: 'reference only; accounts/passwords are NOT restored from backup' };
  writeFileSync(join(dir, 'manifest.json'), JSON.stringify(manifest, null, 2));
  console.log(`OK  ${s.school_code}  ${s.name}  -> ${dir}`);
}
console.log(bad ? `\n${bad} table(s) had errors - manifest dekhein.` : '\nBackup complete.'); process.exit(bad ? 1 : 0);
