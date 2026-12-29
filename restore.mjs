// Backup restore - sirf EK school ke liye, aur by default sirf MISSING rows wapas daalta hai (kuch overwrite/delete nahi).
//   dry-run (default):  node scripts/restore.mjs backups/SS-ABC123/2026-12-09T02-00-00Z
//   asal restore:       node scripts/restore.mjs <folder> --apply
//   maujooda rows bhi backup wali values par wapas: --apply --overwrite   (code type karna parta hai)
// Pehle STAGING Supabase project par try karein. Accounts/passwords restore nahi hote (Supabase Auth alag hai).
import { createClient } from '@supabase/supabase-js';
import { readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createInterface } from 'node:readline/promises';
import { join } from 'node:path';
import { TABLES, GENERATED } from './tables.mjs';

const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env;
const dir = process.argv[2]; const apply = process.argv.includes('--apply'); const overwrite = process.argv.includes('--overwrite');
if (!dir || !SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) { console.error('Usage: SUPABASE_URL=.. SUPABASE_SERVICE_ROLE_KEY=.. node scripts/restore.mjs <backup-folder> [--apply] [--overwrite]'); process.exit(1); }
const m = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8'));
const db = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const { data: sc } = await db.from('schools').select('id, school_code').eq('id', m.school_id).maybeSingle();
if (!sc || sc.school_code !== m.school_code) { console.error('Is backup ka school is database mein nahi mila (ya code match nahi). Rok diya gaya.'); process.exit(1); }
if (apply && overwrite) { const rl = createInterface({ input: process.stdin, output: process.stdout }); const a = await rl.question(`Overwrite mode. Tasdeeq ke liye school code (${m.school_code}) likhein: `); rl.close(); if (a.trim() !== m.school_code) { console.log('Cancel.'); process.exit(1); } }

console.log(`${apply ? 'APPLY' : 'DRY-RUN'}  school=${m.school_code} (${m.school_name})  mode=${overwrite ? 'overwrite' : 'missing-only'}`);
let problems = 0;
for (const t of TABLES) {
  const f = join(dir, `${t}.json`); if (!existsSync(f) || !m.tables[t] || m.tables[t].error) { console.log(`skip ${t}`); continue; }
  const body = readFileSync(f, 'utf8');
  if (createHash('sha256').update(body).digest('hex') !== m.tables[t].sha256) { console.error(`CHECKSUM MISMATCH ${t} - file kharab/badli hui, rok diya.`); process.exit(1); }
  const rows = JSON.parse(body).map((r) => { const o = { ...r, school_id: sc.id }; for (const g of GENERATED[t] || []) delete o[g]; if (t === 'fees') o.paid = 0; return o; }); // paid ko payments trigger dobara nikalta hai
  if (!rows.length) { console.log(`ok   ${t}: 0`); continue; }
  if (!apply) { console.log(`plan ${t}: ${rows.length} rows`); continue; }
  let done = 0;
  for (let i = 0; i < rows.length; i += 200) {
    const chunk = rows.slice(i, i + 200);
    const r = await db.from(t).upsert(chunk, { onConflict: 'id', ignoreDuplicates: !overwrite });
    if (!r.error) { done += chunk.length; continue; }
    for (const row of chunk) { const x = await db.from(t).upsert(row, { onConflict: 'id', ignoreDuplicates: !overwrite }); if (x.error) { problems++; console.error(`  ${t} ${row.id}: ${x.error.message}`); } else done++; }
  }
  console.log(`done ${t}: ${done}/${rows.length}`);
}
console.log(problems ? `\n${problems} row(s) restore nahi hui (upar dekhein).` : '\nFinished.');
if (apply) console.log('Ab app mein data verify karein (students/fees/attendance counts backup manifest se milayein).');
