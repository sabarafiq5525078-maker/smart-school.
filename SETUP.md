# Setup guide (aasaan tareeqa)

## 1. Supabase (database)
1. https://supabase.com par free account aur **New project** banayein.
2. **SQL Editor** kholein. `supabase/migrations/` ki files **isi tarteeb se**, ek ek karke paste karke **Run** karein:
   001, 002, 003, 004, 005. Error aaye to aage na barhein.
3. **Project Settings > API** se Project URL, anon key aur service_role key copy karein.

Agar database pehle se chal raha hai to pehle backup lein, aur sirf woh migrations chalayein jo abhi tak nahi chali.

## 2. GitHub
1. ZIP ko extract karein.
2. GitHub par nayi **private** repository banayein.
3. `smart-school` folder ke **andar** ki sari files upload karein (GitHub Desktop se aasaan hai; `.github` jaise hidden folders bhi jane chahiye).

## 3. Netlify
1. **Add new site > Import from Git** aur apni repository chunein.
2. **Environment variables** mein `.env.example` wale naam aur apni asal values dalein:
   - NEXT_PUBLIC_SUPABASE_URL
   - NEXT_PUBLIC_SUPABASE_ANON_KEY
   - SUPABASE_SERVICE_ROLE_KEY (secret)
   - ANTHROPIC_API_KEY (sirf AI Assistant ke liye, secret)
   - AI_MODEL
   - NEXT_PUBLIC_SITE_URL (optional)
   - SCHOOL_SIGNUP_EMAIL_VERIFICATION (on / off)
3. **Deploy** dabayein.
4. Supabase > **Authentication > URL Configuration** mein Netlify ka link Site URL aur Redirect URLs mein dalein.

## 4. Deploy ke baad check
- Do alag test schools register karein. Ek school ko doosre ka data nazar nahi aana chahiye.
- Student add karein, attendance lagayein, fee aur result enter karein.
- Asli bachon ka data dalne se pehle ye sab test zaroor karein.

## Feature photos (optional)
`public/features/README.md` mein file names diye hain. Photo na ho to illustration khud dikhti hai.
