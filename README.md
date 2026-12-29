# Local test stack (no Supabase account needed)

Ye folder sirf testing ke liye hai; deploy se iska koi talluq nahi.

Zaroorat: PostgreSQL 16, PostgREST 12 (github.com/PostgREST/postgrest/releases), Node 20+, Python 3 + `playwright` + `pillow`.

1. Database: `supabase_stub.sql` (Supabase ke roles / auth / storage ka chhota nakli version), phir `001`..`005` migrations isi tarteeb se.
2. `registration_sql.test.sql`:  `psql -d smartschool -f registration_sql.test.sql` (aakhir mein "N passed, 0 failed").
3. PostgREST `postgrest.conf` se, `node gateway.mjs` (Supabase jaisa /auth /rest /storage gateway), aur app `.env.local` mein `NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321` + `node gateway.mjs keys` ki dono keys.
4. `python3 e2e_registration.py` aur `python3 responsive_check.py` (app `http://127.0.0.1:3000` par chal rahi ho).

Gateway mein `pg` package chahiye (`npm i pg`). Gateway storage ki asli RLS policies chala kar upload allow/deny karta hai.
