# Security Documentation
- **Tenant isolation**: har school-owned table me `school_id` (default = `current_school_id()` from logged-in user's profile). RLS policies har SELECT/INSERT/UPDATE/DELETE par `school_id = current_school_id()` check karti hain. Client se school_id kabhi trust nahi hota.
- **Composite foreign keys** `(id, school_id)`: ek school ka student doosre school ki class se link nahi ho sakta.
- **Class-level**: teacher ke liye `teacher_has_class(class_id)` – attendance/results/students sirf assigned classes ki. Parent/Student sirf apne bachon/apna record.
- **Roles**: super_admin, school_owner, administrator, principal, accountant, teacher, parent, student. Salary/payroll sirf owner/administrator/accountant. Super admin ke liye school data tables par koi policy nahi (sirf schools metadata + plans).
- **Column protection**: users apna plan/payment status, role, fees.paid, audit/login logs khud nahi badal sakte.
- **Storage**: private bucket `school-files`, path `school_id/...`; policy folder-match + staff-only.
- **Secrets**: service role & AI key sirf server (API routes). Frontend me sirf anon key (RLS ke bagair bekar).
- **API**: Bearer token verify, rate limit, input validation, role escalation block (owner/superadmin nahi banaye ja sakte).
- **Auth**: Supabase Auth (bcrypt hashing), email verification, password reset, optional TOTP 2FA, login events.
- **Audit logs**: students, teachers, fees, payments, results, payroll, classes, timetable par trigger.
- **XSS**: React escaping; print templates HTML-escape karte hain. **SQLi**: parameterized PostgREST. **CSRF**: token header auth (cookies nahi).
- **Headers**: HSTS, X-Frame-Options, nosniff, Referrer-Policy (next.config.js).
- **Known limits**: in-memory rate limit serverless me best-effort; failed-login attempts Supabase Auth ki apni rate limiting par hain (apne table me log nahi hote).

## Attendance Register (v4)
- **Writes sirf RPC se:** `attendance`, `attendance_sessions`, `attendance_corrections`, `student_requests` par `authenticated` se insert/update/delete REVOKE hai. `submit_attendance` / `correct_attendance` (SECURITY DEFINER, `search_path=public`) har call par login, school, class assignment (`att_can_mark`), date rules, holiday, duplicate (`unique(school_id,class_id,date)`) aur "har active student mark" check karte hain. `anon` ka EXECUTE revoke hai.
- **Read functions SECURITY INVOKER:** `attendance_register`, `attendance_range_summary`, `attendance_day_summary` waghera RLS ke tehat chalte hain, is liye teacher ko sirf apni class ka data milta hai.
- **Teacher limits:** sirf aaj ki date, sirf apni class; purani date ki correction sirf Principal/Admin. Student record mein sirf `update_student_details` (father, roll, contact, address); naya student sirf request (Principal approve karta hai).
- **Delete:** `students_del` policy ab sirf Principal/Owner; BEFORE DELETE trigger snapshot `student_deletions` mein likhta hai; RPC mein student ID typed confirmation.
- **Audit:** `attendance`, `attendance_sessions`, `student_requests`, `school_holidays` par `audit_row` trigger; corrections ka alag tafseeli log (purani/nayi value, wajah, kis ne).
- **Class teacher logins API** (`/api/class-teachers`): Bearer token verify, role Principal/Admin/Owner, school_id server se, class/teacher usi school ke hone ka check, rate limit. Service-role key sirf server par.
- **Known limits:** rate limit in-memory (best-effort). Teacher ka disabled login purane JWT par expiry tak (aam taur par 1 ghanta) chal sakta hai.

## Multi-School Login (v5)
- **School-gated login:** `/login` par pehle school chunna parta hai (`public_schools()` sirf naam/shehar/type/code deta hai, koi UUID nahi). Password `POST /api/auth/login` par server verify karta hai; token tabhi milta hai jab account ka `school_id` chune hue school se match kare (warna token foran revoke + generic error). Ek school ka password doosre school par nahi chalta.
- **Passwords:** Supabase Auth mein bcrypt hash; app ke tables, browser storage ya files mein kabhi nahi. Policy `lib/password.ts` (10+ chars, 3 qisam, common/email-based reject) server aur browser dono par.
- **Lockout:** 5 ghalat koshishein (15 min window) => us school+email par 15 min lock; ek IP se 20 ghalat => IP lock. Lock password check se *pehle* dekha jata hai. Admin Security page se *Unlock* kar sakta hai. Table `login_attempts` browser ko nazar nahi aata.
- **Sessions:** idle auto-logout (school ke liye 5–480 min, default 30, 60 sec pehle warning, tamam tabs mein); Logout = `signOut(scope: global)` + local/session storage + cache saaf + hard reload; password badalne ya reset par sab sessions band. Private pages par `Cache-Control: no-store`.
- **Suspend:** `current_school_id()` suspended school ke liye NULL deta hai, is liye RLS se ek hi jagah foran saara data band.
- **Backups:** `scripts/backup.mjs` har school ka alag folder + sha256 manifest; GitHub Actions nightly (AES-256 encrypted artifact); `scripts/restore.mjs` sirf ek school, default missing-only, checksum verify, dry-run default.
- **Known limits (imandari se):**
  1. Lockout hamari login API par lagu hai. Koi hamla-awar Supabase ka `/auth/v1/token` endpoint seedha anon key se bhi hit kar sakta hai; us par sirf Supabase ki apni rate-limit + strong password policy bachati hai. Behtari: Supabase → Auth → Attack Protection mein CAPTCHA (Turnstile) on karein, aur "Password requirements" Supabase mein bhi lagayein.
  2. Lockout ka ulta asar: koi jaan-boojh kar kisi ki email par ghalat koshishein kar ke usay 15 min ke liye lock kar sakta hai. Admin *Unlock* se foran khol sakta hai.
  3. Rate limit `lib/server.ts` in-memory hai (serverless mein best-effort); asli lockout database mein hai.
  4. Backup mein Auth accounts/passwords nahi hote; restore ke baad users ko zaroorat ho to dobara banayein.
  5. Class-teacher logins par school-wise 2FA zabardasti lagu nahi (optional hai); Owner ke liye on karne ki sakht salah.

## PWA (installable app) – cache aur privacy
- **Cache allow-list:** service worker (`scripts/sw.template.js`) sirf `/_next/static/*` (hashed JS/CSS/fonts), icons, manifest aur `offline.html` cache karta hai. Baaqi sab network ke hawale.
- **Kabhi cache nahi:** `/api/*`, `/dashboard/*`, `/login`, `/register`, `/reset`, `/forgot`, `/_next/data`, `/_next/image`; HTML pages (navigation hamesha network; sirf network na ho to offline page); doosre origins (Supabase auth/data); `Authorization` header wali requests; `no-store`/`private` responses; non-GET requests (attendance submit, fees, registration).
- **Source of truth:** server database. Offline mein koi write queue nahi; `rpc()` aur forms offline par saaf error dete hain, kabhi false success nahi.
- **Logout:** `wipeLocalData()` localStorage/sessionStorage ke `sb-*`/`ss_*` nishan aur gair-`ss-static-*` caches saaf karta hai. Service worker ko `CLEAR_CACHES` message se bhi saari `ss-` caches khali karne ko kaha ja sakta hai.
- **Updates:** har build par naya BUILD ID; purani `ss-static-*` cache `activate` mein delete. Naya worker user ke "Update" dabane par hi activate hota hai.
- **Headers:** `/sw.js` no-store, `worker-src 'self'`, `manifest-src 'self'`, baaqi purane security headers jaisay hain.
- **Test:** `tests/pwa.test.mjs` is allow-list ko 40 se zyada checks se parakhta hai (private paths, Supabase, token header, POST, cache audit, size limit).
