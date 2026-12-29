# SMART SCHOOL – Setup & Deployment (Urdu / Roman Urdu)

Multi-school management system: **Next.js + Supabase (PostgreSQL, Auth, RLS, Storage) + Netlify**.

## 1) Supabase setup (free account)
1. https://supabase.com par account banayein → **New project** (region: Singapore/Mumbai, ek strong DB password).
2. **SQL Editor → New query** → `supabase/migrations/001_smart_school.sql` ka poora content paste karein → **Run** (sirf ek baar).
3. **Project Settings → API** se copy karein: `Project URL`, `anon public key`, `service_role key` (service_role SECRET hai).
4. **Authentication → URL Configuration**: *Site URL* = apni Netlify site (deploy ke baad), aur *Redirect URLs* mein `https://YOUR-SITE.netlify.app/**` add karein.
5. **Authentication → Providers → Email**: "Confirm email" ON rakhein (email verification).
6. **Authentication → Emails/SMTP**: free Supabase email limited hoti hai; production ke liye apna SMTP (Resend/Brevo/Gmail) lagayein.
7. (Optional 2FA) Authentication → Multi-Factor → TOTP enabled honi chahiye (default on).
8. **Backup (zaroori, asli school data ke liye):**
   - Asli data ke liye Supabase **Pro plan** lein: us mein roz automatic backup hota hai (Database -> Backups). Free plan mein automatic backup NAHI hota.
   - Free ho ya Pro, har hafte app mein **Settings -> Download full backup** dabayein aur file computer + Google Drive par rakhein (sirf school owner/administrator ke liye).
   - Photos/documents ke liye Supabase **Storage -> school-files** se alag download karein.
   - Advanced: `npx supabase db dump --db-url "CONNECTION_STRING" --data-only -f backup.sql`.
   - Backup file ko kabhi restore kar ke check karein, sirf rakhna kaafi nahi.

## 2) Super Admin (aap, platform owner) banana
1. Pehle website par `/register` se ek account banayein ya Authentication → Users → *Add user* se apna email add karein.
2. SQL Editor mein chalayein (email apni dein):
```sql
-- agar user register se bana tha to uska school hata dein aur role badal dein
update public.profiles set role = 'super_admin', school_id = null where id = (select id from auth.users where email = 'YOUR@EMAIL.com');
```
(Agar profile row nahi hai: `insert into public.profiles(id, role, full_name) select id,'super_admin','Platform Admin' from auth.users where email='YOUR@EMAIL.com';`)

## 3) Netlify par deploy
> Zip ko Netlify mein seedha drag-drop **na** karein – Next.js API routes (AI, user creation) ke liye build zaroori hai.
1. Zip extract karein → GitHub par naya (private) repository banayein → saari files upload/push karein (`.env` kabhi upload na karein).
2. https://app.netlify.com → **Add new site → Import from Git** → repo chunein. Build command `npm run build` (netlify.toml mein pehle se hai).
3. **Site configuration → Environment variables** mein add karein:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`  (secret)
   - `ANTHROPIC_API_KEY`  (AI ke liye, https://console.anthropic.com; ke baghair baqi sab chalta hai, sirf AI page error dega)
   - `AI_MODEL` (optional, default `claude-sonnet-5-5`)
4. **Deploy site**. Phir Supabase mein Site URL (step 1.4) update karein.

Local chalane ke liye: `.env.example` ko `.env.local` banayein, values bharein, `npm install && npm run dev`.

## 4) Pehli dafa istemal
1. `/register` se school register → email verify → `/login`.
2. Classes banayein → Subjects → Students/Teachers.
3. **Users & Roles** se teacher/accountant/parent accounts banayein; Students/Teachers form mein account link karein.
4. **Teacher Assignment** se teacher ko class dein (teacher sirf wohi classes dekhta hai).
5. Fees banayein → Payments likhein → receipt print.

## 5) Testing
`docs/TESTING.md` aur `tests/isolation.test.mjs` dekhein.

## 6) Jo shamil NAHI hai (aage ka kaam)
- Real payment gateway (JazzCash/Easypaisa/Stripe) – abhi nahi; plans platform admin manually activate karta hai.
- SMS / WhatsApp / email bhejna – messages draft + approval ka system hai, bhejne ke liye provider (Twilio, WhatsApp Business API) chahiye.
- AI Timetable Generator aur AI Document Assistant (OCR/PDF extraction) – nahi bane; timetable manual hai magar conflicts database rokta hai.
- Asli `.xlsx` export – abhi CSV (Excel mein khulta hai); PDF browser ke Print → Save as PDF se.
- Online admission form (public) – admissions ab staff andar se enter karta hai.
- Per-school custom grading scale – abhi Pakistani board style (A1–F) fixed hai.
- PWA offline mode – sirf install support.

## 7) Premium redesign (v3 – Emerald & Teal)
**Nahi badla:** database (`001_smart_school.sql`), RLS, API routes, login/register logic, saare 35+ modules. Koi migration chalane ki zaroorat nahi.

**Naya theme (purani purple theme poori hata di gayi):** Emerald `#087F6A`, Teal `#35B7A2`, Deep Forest `#124E45`, Soft Cream `#F5EBDD`, Light Mint `#E8F5F0`, Dark Text `#263A35` – `tailwind.config.ts` + `app/globals.css`. Purane token naam (navy/royal/soft/lilac/charcoal) wohi rakhe gaye, bas unke rang badle, is liye har page khud naye rang mein aa gaya.

**Naya / behtar:**
- **Animated circular features** (`components/FeatureSystem.tsx`): hero mein do ghoomti hui orbit rings (12 core modules, har circle clickable, hover par beech mein naam, ruk kar click aasaan) aur neeche "constellation" grid jis mein har module ka apna rang, icon, naam, tairti harkat, ghoomti ring aur hover glow hai. Har circle asli module ka link hai. Circles overlap nahi karte (har screen size par napa gaya).
- Naya SM logo (Emerald/Teal), header ke top-right mein, bahar ki ring aahista ghoomti hai (`components/Logo.tsx`, `public/icon*.{svg,png}`).
- Light premium header (dropdown mein icons), class search bar (placeholder: *Search Your Class or Enter Class Number...*), "Why Smart School" section, light AI/security sections, smooth FAQ dropdown.
- Dashboard: welcome banner, aaj ki student/teacher attendance ke donut charts, naye rang ke stat cards aur charts, light sidebar.
- Page transitions (`app/template.tsx`) aur loading screen (`app/loading.tsx`). `prefers-reduced-motion` mein sab animation band.
- Catalog `lib/features.ts` mein hai; naya module banane par yahin ek entry add karein – circle khud ban jayega.

**Zaroori:** `npm install && npm run dev` se local chala kar ek dafa dekh lein; footer ki contact details `app/page.tsx` mein badlein.

## 8) Digital Attendance Register (v4) — naya
Paper register ki jagah mukammal digital register, isi Smart School ke andar (nayi app nahi). Purani tamam modules, design, login aur database jas ke tas hain.

**Setup (zaroori):** Supabase → SQL Editor mein `supabase/migrations/002_attendance_register.sql` ek dafa chalayein (001 ke baad). Phir deploy karein. `npm install` mein koi nayi library nahi lagi.

**Kaun kya karta hai**
| Role | Kya kar sakta hai |
|---|---|
| Principal / Owner / Administrator | Poora school: dashboard, har class ki attendance, kisi bhi date ki correction (wajah ke saath), students add/approve/left/archive, calendar & holidays, class teacher logins, correction log. Permanent delete sirf Principal/Owner. |
| Class Teacher (har class ka alag login) | Sirf apni class: aaj ki attendance lagana + Submit, apne absent/present naam, history, monthly register, reports, naye student ki *request*, apne students ka contact/roll update, aaj ki attendance ki correction. |
| Accountant | Dashboard aur reports (sirf dekhna). |
| Parent / Student | Sirf apne bachay ki monthly attendance calendar. |

**Class teacher login banana:** Principal → Attendance → *Class Teacher Logins* → class ke saamne “Naya login” → email + password (Generate button) → details teacher ko dein. Isi jagah password reset, login band/chalu aur class assign/unassign hota hai. (Purana *Users & Roles* page bhi chalta hai; wahan se banaya teacher bhi *Teacher Assignment* se class mein lag jata hai.)

**Roz ka kaam:** Teacher login → Daily Attendance → Sab Present dabayein, sirf absent/late/leave tabdeel karein → **SUBMIT ATTENDANCE** → foran Present/Absent/Late/Leave ki ginti aur absent students ke naam, roll, ID (parent ko call/WhatsApp button ke saath). Date Asia/Karachi se khud aati hai aur raat 12 baje khud agle din par chali jati hai.

**Qaide (database mein enforce, sirf screen par nahi)**
- Ek class + ek date = sirf ek submission. Dobara submit nahi; tabdeeli sirf *Edit Attendance* (wajah zaroori, har badlaav `attendance_corrections` mein hamesha ke liye).
- Teacher: sirf aaj ki date, sirf apni class. Principal: koi bhi (guzri hui) date. Aane wali date kisi ke liye nahi.
- Register mukammal hona chahiye: class ke tamam active students mark hon (submit se pehle unmarked ki warning aati hai).
- Weekend/holiday par attendance nahi lagti (Calendar & Holidays se configure; weekend par school khula ho to “Working day” set karein).
- `attendance` table par direct insert/update/delete band hai; likhna sirf server functions (`submit_attendance`, `correct_attendance`) se hota hai.
- Left/Archived student active list aur aainda attendance se hat jata hai, purani history aur reports mehfooz. Permanent delete par student ID likhna zaroori; snapshot `student_deletions` mein.
- Attendance % = (Present + Late) ÷ record kiye gaye din (Leave % mein shamil nahi hota).

**Extras jo shamil hain:** parent ko WhatsApp/call (absent list se), lagatar 3+ din absent aur 75% se kam attendance ki list, deadline (default 10:00 PKT) ke baad laal “overdue” alert, draft auto-save (internet/refresh se mehnat zaya nahi), school-wide dashboard + charts, student individual calendar report, class-wise/school-wide reports, correction audit log.

**Reports:** Print/PDF (browser ka *Save as PDF*, A4, school header + signature lines; monthly register landscape), Excel (`.xls`, Excel mein khulti hai) aur CSV.

**Purana data:** purani attendance ke liye sessions khud ban jati hain. Agar purane students mein duplicate roll numbers hain to migration notice deti hai aur unique-roll index nahi lagati — pehle duplicates theek karein.
**Tabdeeli:** Students ka permanent delete ab sirf Principal/Owner kar sakta hai (pehle Administrator bhi kar sakta tha). Students ke status mein “archived” ka option aaya.

## 9) Multi-School Secure Login (v5) — naya
**Setup (zaroori):** Supabase SQL Editor mein `supabase/migrations/003_multischool_login.sql` ek dafa chalayein (001 aur 002 ke baad; dobara chalane se koi nuqsan nahi). Neeche *Messages* mein `VERIFY` ki teeno lines `0` aani chahiyein. Phir deploy karein. `npm install` mein koi nayi library nahi.

**Purana data:** aap ke maujooda schools aur unka tamam data (students, fees, attendance…) pehle se `school_id` ke saath hai, 003 un ko chhoota nahi — sirf har school ko ek `School Code` (jaise `SS-A1B2C3`) deta hai. Koi record delete/duplicate nahi hota. **Migration se pehle Supabase mein backup lein** (Pro: Database → Backups; ya `node scripts/backup.mjs`).

**Kya naya hai**
- **School selection page** (`/login`): schools ke cards (search, School Code se kholna), phir sirf us school ka email + password. Galat school ka password kaam nahi karta. Pehle se login ho to doosra school kholne ke liye logout zaroori.
- **Naya school add karna:** Platform admin → Platform → *Add school* (naam, owner email, strong password + confirm; School ID/Code khud banta hai). Purana `/register` bhi chalta hai.
- **Lockout:** 5 ghalat koshishein = 15 min lock; admin Security page se Unlock kar sakta hai aur login attempts dekh sakta hai.
- **Session security:** idle auto-logout (Security page se 5–480 min), "Logout everywhere", password badalne par sab devices logout, logout ke baad back button se data nahi khulta.
- **Password policy:** 10+ characters, strength meter, Generate button, common passwords reject — register, reset, teacher login, users sab jagah.
- **School suspend/activate** (platform admin): suspend hote hi us school ke users foran band, data mehfooz.
- **Dashboard header:** school logo, school name + code, aaj ki date, notifications, logout.
- **Public list se hatna:** School Owner Security page se apna school list se hata sakta hai (phir sirf School Code se khulta hai).
- **Automatic backup:** `.github/workflows/backup.yml` roz raat har school ka alag encrypted backup (GitHub Secrets: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `BACKUP_PASSPHRASE`; repo private). Restore: `node scripts/restore.mjs <folder>` (dry-run), phir `--apply`. Pehle staging par try karein.
- Test: `docs/TESTING.md`.

**Aap ke sawal "har school ka alag password":** har school ka owner/admin apna email+password rakhta hai, aur teachers/staff ke apne alag accounts. Ek shared password sab ke liye rakhna kam mehfooz hota (pata nahi kis ne kya kiya, ek leak = sab khula), is liye yeh design chuna gaya.

## 10) PWA – Installable App (v6) — naya
**Nahi badla:** database, migrations (001/002/003), login/multi-school security, API routes, tamam modules. **Koi nayi migration ya nayi library nahi.** Sirf deploy karna hai.

**Kya mil gaya**
- **Installable app:** Windows laptop/desktop (Chrome aur Edge), Android (Chrome), iPhone/iPad (Safari → Add to Home Screen). Apni alag window, SM logo, naam *Smart School*, address bar ke baghair. Install guide app ke andar bhi hai: `/install` (footer mein *Install App* link) aur login/dashboard par chhota install card.
- **Manifest** (`public/manifest.json`): standalone, theme `#087F6A`, background `#F5EBDD`, icons 192/512, **maskable** 192/512, Apple touch icon 180, favicon, shortcuts (Attendance, Students).
- **Service Worker** (`scripts/sw.template.js` → build par `public/sw.js`): sirf *public* static files (JS/CSS/fonts/icons) cache hoti hain, tez loading ke liye. Internet na ho to **offline page** (`public/offline.html`).
- **Update notification:** har deploy par naya BUILD ID; users ko "Smart School ka naya version tayyar hai – Update karein" nazar aata hai. Update sirf click par lagta hai (kaam ke beech reload nahi hota). Purani cache khud replace hoti hai. Database ko koi asar nahi.
- **Offline banner:** internet jaate hi neeche wazeh paigham; attendance/fees/registration offline mein **save nahi hotay aur kabhi "save ho gaya" nahi dikhaya jata** (server par pohanchne par hi save).
- `/api/health` – deploy ke baad check ke liye (koi secret wapas nahi karta).

**Privacy (aap ki shart ke mutabiq):** service worker in cheezon ko kabhi nahi chhoota: `/api/*`, `/dashboard/*`, `/login`, koi bhi HTML page, Supabase ki requests, Authorization/token wali requests, aur har POST/PUT/DELETE (attendance, fees, registration). Cache mein sirf allow-listed public files jati hain. Logout par local data saaf hota hai (pehle jaisa). Detail: `docs/SECURITY.md` → *PWA*. Ek baat jo pehle se hai: attendance ka *unsent draft* (abhi submit nahi hui) browser ke localStorage mein rehta hai aur logout/submit par saaf hota hai.

### Deploy (Netlify, HTTPS khud milta hai)
1. Section 3 ke mutabiq GitHub par push → Netlify *Import from Git*. Build command `npm run build` (yeh khud `prebuild` mein service worker ka naya version stamp karta hai – kuch alag nahi karna).
2. Environment variables wahi: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (+ optional `ANTHROPIC_API_KEY`). Custom domain ho to `NEXT_PUBLIC_SITE_URL` bhi.
3. Deploy ke baad: `https://YOUR-SITE/api/health` kholein → `{"ok":true,"configured":true}` aana chahiye. `configured:false` ho to env variables check karein.
4. Supabase → Authentication → URL Configuration: *Site URL* aur *Redirect URLs* mein apna **https** link (aur custom domain) daalein.
5. Frontend aur backend ek hi site (Next.js API routes) hain, is liye alag CORS setup ki zaroorat nahi; Supabase apni CORS khud sambhalta hai.
> PWA sirf **HTTPS** (ya localhost) par install hoti hai. Netlify ka link HTTPS hi hota hai.

### Install karne ka tareeqa (deploy ke baad, aap ke Windows PC par)
1. **Chrome ya Edge** mein apna deployed link kholein.
2. Address bar ke right side mein **Install** ka nishan (monitor + neeche teer) dabayein → **Install**. (Chrome: ⋮ → Cast, save and share → *Install page as app*. Edge: ⋯ → Apps → *Install this site as an app*; Edge mein Desktop shortcut / Start pin ke options aate hain.)
3. Smart School ab Start Menu/Desktop par SM logo ke saath hai aur apni window mein khulta hai.
- **Android:** Chrome → ⋮ → *Install app*. **iPhone/iPad:** Safari → Share → *Add to Home Screen*.
- **Hatana:** Windows Settings → Apps, ya app window ⋮ → Uninstall.

### Naya version deploy karna
Code badal kar push karein → Netlify deploy. Jo user app khole hoga use kuch der mein (ya dobara kholne par) update notification milegi → *Update karein*. Pehle submit kar lein jo bhar rahe hon.

### Check karne ke commands
```
npm run check:pwa     # manifest, icons ke asli size, zaroori files, SW stamp
npm run test:pwa      # service worker ki privacy/offline/update logic (koi browser nahi chahiye)
```
`docs/TESTING.md` mein deploy ke baad ki manual checklist (Windows, Edge, Chrome, Android, iPhone) bhi hai.

**Jo shamil NAHI hai (jaan-boojh kar):** offline attendance queue (offline mein save karna) – ismein encryption, conflict aur duplicate ka khatra hai; abhi sirf online save hota hai. Push notifications. Play Store/App Store listing. Install ke waqt screenshots wala "rich install" dialog (optional, baad mein add ho sakta hai).

---

## Design refresh (frontend only)

Sirf frontend badla gaya: backend, database, API, login aur security ko haath nahi lagaya gaya.

- **Theme**: Royal Purple / Midnight Navy / Gold. Saare rang `app/globals.css` ke top par (`:root` = Light, `html.dark` = Dark). Tailwind ke purane naam (`navy`, `royal`, `mint` ...) wahi hain, bas ab CSS variables se aate hain, is liye har page dono themes mein khud sahi dikhta hai.
- **Light / Dark button**: `components/ThemeToggle.tsx` (header, dashboard aur login/register par). Pasand `localStorage` (`ss-theme`) mein save hoti hai; `app/layout.tsx` ki chhoti script page khulte hi laga deti hai.
- **Homepage**: ek hi Intro Box (`.intro-box`), phir rectangular feature cards (`components/FeatureSystem.tsx`). Har card ek asli module ka link hai (`lib/features.ts`).
- **Illustrations**: `components/FeatureArt.tsx`. 12 main modules ki apni alag illustration; baqi modules ka icon-based art.
- **Logo**: `components/Logo.tsx`. Naye icons ke liye `public/icon.svg` badal kar `node scripts/generate-icons.mjs` chalayein.

---

## 11) Examination Management + School Logo (v7) — naya
**Setup (zaroori, is tarteeb se):**
1. Supabase mein pehle **backup** lein, phir SQL Editor mein `supabase/migrations/004_examination_system.sql` ek dafa chalayein (001–003 ke baad; dobara chalane se nuqsan nahi). Messages mein `VERIFY 1` ki value `0` honi chahiye.
2. Naya code deploy karein. `npm install` mein koi nayi library nahi.

**Menu mein naya:** Examination (dashboard), Date Sheets, Question Papers, Marks & Result Cards. Har class ke page par bhi tabs hain: Exams, Date Sheet, Papers, Marks & Cards. Purana *Results* page aur baqi sab features jas ke tas hain.

**Kya milta hai**
- **Add New Examination:** 14 exam types, academic year, class (section class ke saath juda), subject, date/time, total/passing marks, duration, room, examiner, syllabus, instructions, question paper aur date sheet upload (PDF/PNG/JPG, 10MB), notes.
- **Dashboard:** upcoming / ongoing / completed / all, search (naam, class, subject, date), filters (type, class, saal, tareekh), edit, delete (confirmation; marks hon to DELETE likhna), paper upload/download, history (activity log + result summary).
- **Date Sheets:** subject-wise entries, clash warning, "Add all class subjects", Print/PDF, CSV, Share (app notification sirf us class ke students/parents/teachers ko, WhatsApp text, copy).
- **Question Paper Library:** class/subject/type/saal ke mutabiq, search, view/download, replace, edit, archive (purane saal), delete.
- **Marks & Results:** marks grid (Enter se agla student), percentage/grade/pass-fail khud, class result sheet (position, pass %, topper), student result card, sab cards ek saath, Print/PDF, Excel, CSV. Pass/fail ab exam ke **Passing Marks** se (khali ho to 33%).
- **Result Publish:** marks enter hotay hi students/parents ko nazar nahi aate; admin *Publish result* dabaye tab dikhte hain.

**Security (database mein enforce):** har record school_id + class se bandha; doosre school/class ka subject, student ya file link nahi ho sakta. Student/parent sirf apni class ka *shared* exam/date sheet aur *published* result dekhte hain, question paper kabhi nahi. Teacher sirf apni assigned classes ke exams/papers/marks. Papers ki files private storage mein `<school>/exams/<class>/...`, access sirf admin ya us class ka teacher (teacher delete nahi kar sakta).
**Tabdeeli jo aap ko pata honi chahiye:** pehle har member school ke tamam exams dekh sakta tha, ab sirf apni class ke. Maujooda exams aur results published mark ho jate hain taake students ko pehle jaisa dikhta rahe.

**School Logo:** Settings → School Logo (owner/administrator): upload, replace, remove. PNG/JPG/WEBP, 2MB, kam az kam 128×128 (SVG band, script ke khatre se). Logo public bucket `school-logos` mein (folder = School Code) aur dashboard header/sidebar, login page, home footer aur sab printed date sheet/result documents mein asli tanasub ke saath nazar aata hai; na ho to school ke pehle harf ka badge.
**Third-party brand logos:** is project mein koi (Google, Supabase waghera ka) brand logo nahi tha; sirf Smart School ka apna vector SVG logo hai, jo har size par saaf rehta hai.

**PDF:** browser ke Print → *Save as PDF* (Urdu/English dono sahi). Alag PDF-library nahi lagayi.

## 12) Premium Chocolate Theme + 3-Step Registration (v7) — naya

### Setup (zaroori, sirf 2 kaam)
1. Supabase **SQL Editor** mein `supabase/migrations/005_registration_flow.sql` ek dafa chalayein (001, 002, 003 aur **004_examination_system** ke baad, isi tarteeb se). Dobara chalane se koi nuqsan nahi, koi purana data nahi chhoota. Neeche *Messages* mein `VERIFY: 6 of 6 new columns` aur `4 of 4 duplicate-protection indexes` aana chahiye. Agar 4 se kam aaye to purane data mein duplicate hain (NOTICE lines batayengi); unhein theek kar ke file dobara chalayein.
2. Deploy karein. `npm install` mein koi nayi library nahi. Optional env: `SCHOOL_SIGNUP_EMAIL_VERIFICATION` (default `on`, `.env.example` dekhein).

### Naya registration flow
| Step | Kahan | Kya hota hai |
|---|---|---|
| 1. Register Your School | `/register` (public) | School name, logo, address, contact, email, principal, username, password. Server har cheez dobara check karta hai, duplicate email / username / (school name + address) rokta hai, logo school ke apne private folder mein save karta hai. Email verification default ON. |
| 2. Register Your Class | Dashboard → **Registration** → Register Your Class | Class name, section, class teacher, academic year, capacity. Ek se zyada classes/sections. Hamesha aap ke apne school mein save hoti hain. |
| 3. Register Your Students | Dashboard → Registration → Register Your Students | School → Class → Section chunein, phir form (photo, father, DOB, gender, admission no., parent phone/email, address, admission date, previous school optional). Admission number school ke andar unique. Class ki capacity bhar jaye to rok deta hai. |

* **Progress:** Registration hub par 3 cards + progress bar. Naya school pehli dafa login par khud Registration page par aata hai.
* **School Username se login:** login par School Code ki jagah username, aur email ki jagah owner username bhi chal jata hai (server khud owner email dhoondta hai).
* **Security:** `school_id` kabhi browser se nahi liya jata; database function login session se nikalti hai (`register_class`, `register_student`). Sirf School Owner / Administrator / Principal registration kar sakte hain. Doosre school ke folder mein file upload bhi RLS se band hai.
* **Purani classes/students:** nayi columns khali (teacher, year, capacity = `—`) dikhengi; Classes / Students module se edit kar sakte hain. Koi feature hataya nahi gaya.

### Theme (Dark Green & Dark Blue)
Neela (`#2563EB`) bilkul waisa hi hai. Default theme: background Dark Green `#14532D`, borders / hover `#166534`, headings white `#FFFFFF`, secondary text `#E2E8F0`. Sab rang `app/globals.css` ke shuru ke `:root` block mein hain. Chand/Moon button **Dark Green** (default) aur **Dark Blue** theme ke beech badalta hai. Print mein kaghaz safed hi rehta hai.

### Test karna
Local test stack aur automatic tests `tests/local-stack/` mein hain (README wahin). Natija: 73 SQL checks + 39 browser end-to-end checks + 30 responsive checks (320px se 1920px), sab pass.

> **Merge note (v7 = Examination + Registration):** is package mein dono kaam ek saath hain. Supabase mein migrations is tarteeb se chalayein: `001` → `002` → `003` → `004_examination_system` → `005_registration_flow`. School ka logo ab dono jagah (Registration aur Settings → School Logo) public bucket `school-logos` mein jata hai, aur login page par dikhta hai. Test natija (merged): 73 SQL + 39 browser end-to-end + 45 responsive checks, sab pass.
