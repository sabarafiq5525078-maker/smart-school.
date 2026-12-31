# Security Testing – Smart School v5

## Khud chalne wale (internet/Supabase ke baghair)
`npm run test:password` – password policy aur generator.

## Live tests (do schools banane ke baad)
1. Platform admin se **Add school** se school A aur B banayein (alag email + alag strong password).
2. `node tests/multischool.test.mjs` (env variables file ke top par). Yeh check karta hai: A/B password sirf apne school par chalta hai, cross-school login reject, RLS isolation, insert into doosra school block, anon ko kuch nahi, public list mein sirf name/city/type/code, logout ke baad token band, 5 ghalat koshishon par lockout.
3. `npm run test:isolation` (purana, 14 tables par cross-school edit/delete/read test).
4. Test ke baad B ko lock mila ho to B ke admin se Security → *Unlock* karwayein.

## Haath se checklist (aap ki 14 requirements)
| # | Test | Kaise |
|---|---|---|
| 1-2 | Password sirf apne school ke liye | multischool test 1–4 |
| 3-4 | A/B ek doosre ka data nahi dekh sakte | multischool 6–8 + isolation test |
| 5 | URL badal kar doosre school ka data | `/dashboard/class/<B ki class id>` A login se kholen: khali/not found aana chahiye |
| 6 | API se access | browser console mein `supabase.from('students').select('*').eq('school_id','<B id>')` → 0 rows |
| 7-8 | Doosre ke records edit/delete | isolation test |
| 9 | Logout ke baad data | Logout → Back button dabayein → login par wapas; dashboard data nahi aata (no-store headers + token band) |
| 10 | School switching | Logout → B chunein → B ka password → sirf B ka data |
| 11 | Password hash | Supabase → Authentication → Users: sirf `encrypted_password` (bcrypt) hai; app ke kisi table mein password column nahi |
| 12 | Backup/restore | `node scripts/backup.mjs`, phir *staging* par `node scripts/restore.mjs <folder>` (dry-run) aur `--apply` |
| 13 | Purana data | Migration 003 ke Messages tab ki VERIFY lines (0, 0, 0) |
| 14 | Mobile + laptop | Chrome mobile + desktop par login, school card tap, session timeout warning |

## PWA (v6)
**Automated (bina internet/browser ke):** `npm run check:pwa` aur `npm run test:pwa`.

**Deploy ke baad manual checklist (har ek ke aage tick lagayein; yeh aap ki zimmedari hai, kyun ke asli devices par mein nahi chala saka):**
- [ ] `https://YOUR-SITE/api/health` → `{"ok":true,"configured":true}`
- [ ] Chrome (Windows): address bar mein Install nishan aata hai → Install → Start Menu/Desktop par *Smart School* SM logo ke saath, alag window mein khulta hai
- [ ] Edge (Windows): ⋯ → Apps → Install this site as an app → wahi nateeja
- [ ] DevTools (F12) → Application → *Manifest*: koi error/warning nahi, Installability sahi; *Service Workers*: `sw.js` activated
- [ ] Application → *Cache Storage*: sirf `ss-static-…` aur uski andar sirf `/_next/static/…`, icons, `offline.html` – koi `/dashboard`, `/api`, student data nahi
- [ ] Login (do alag schools) → dono ka data alag; logout ke baad Back button se data nahi khulta
- [ ] Attendance submit hoti hai; Fees save hoti hain; naya student register hota hai (online)
- [ ] Wi-Fi band karein: neeche amber banner aata hai; page reload par *Internet connection nahi hai* wala offline page; attendance Submit dabane par "Internet nahi hai – save NAHI hua"
- [ ] Wi-Fi wapas: banner "Internet wapas aa gaya"; app normal chalti hai; pehla data intact
- [ ] Naya deploy (chhoti tabdeeli) → app mein "naya version tayyar hai" → Update karein → tabdeeli nazar aati hai, login/data wahi
- [ ] Android Chrome: Install app → home screen icon (gol/rounded mein logo poora) → standalone khulta hai
- [ ] iPhone Safari: Share → Add to Home Screen → icon theek, browser bar ke baghair khulta hai
- [ ] Mobile par menu/buttons touch-friendly, koi horizontal scroll nahi

**Jo mein ne khud chala kar dekha (development environment, internet/devices ke baghair):** service worker ke unit tests; asli Chromium (headless) mein public files ke saath: manifest parse, Chrome ka installability check (0 errors), SW register/activate, offline page, cache audit, update flow (naya worker waiting → Update → purani cache replace). `next build`, asli Supabase, aur Windows/Edge/Android/iPhone devices par test **nahi** hua.


## Registration flow (v7)
Chalane ka tareeqa: `tests/local-stack/README.md`.
* `registration_sql.test.sql` – 73 checks: validation, duplicate class/admission no/school, capacity, roles (teacher/parent blocked, anon blocked), RLS isolation between two schools.
* `e2e_registration.py` – asli browser: School register -> email verify -> login (username se) -> classes -> students (photo upload) -> duplicates -> capacity -> progress 100%.
* `responsive_check.py` – 6 pages x 5 screen sizes (320, 390, 768, 1280, 1920): koi horizontal overflow nahi.
Haath se dekhne ki cheezein: `Register Your School` par ghalat logo file, bohat lamba naam, dobara wahi username; Class page par wahi class dobara; Students page par bhari hui class.
