# Daily habits

Next.js app with habits, a 3-6-9 affirmation tracker, a water checklist, tasks you can reorder, and a wedding countdown. Data lives in Supabase (Postgres). Deploys to Vercel.

## 1. Supabase
1. Create a project at supabase.com.
2. SQL Editor > New query > paste `supabase/schema.sql` > Run.
3. Authentication > Sign In / Providers > Email. Turn off "Confirm email" if you want to sign in straight away.
4. Project Settings > API: copy the Project URL and the anon (public) key.

## 2. Run locally
```
npm install
cp .env.example .env.local   # paste the two values
npm run dev
```
Open http://localhost:3000, choose "Create an account", then sign in. Your 15 habits are created on first login.

## 3. Deploy on Vercel
1. Push this folder to a GitHub repo.
2. Vercel > Add New > Project > import the repo.
3. Environment Variables: add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
4. Deploy.
5. Supabase > Authentication > URL Configuration: set Site URL to your Vercel URL.

## 4. Keep it private
After you have created your account, go to Supabase > Authentication > Sign In / Providers and turn off "Allow new users to sign up". Row Level Security already limits every table to its own user.
