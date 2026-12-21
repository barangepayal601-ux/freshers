# Freshers' Night — Zero-Install Static + Vercel Voting Website

This is the same **Mister & Miss Freshers Voting** app adapted to match your static workflow (like your other websites) — **no Node.js, no `npm install`, no build step** required on your computer.

All pages are plain HTML/CSS/JS, and all secure database & admin operations run as zero-dependency **Vercel Serverless Functions** inside `api/`.

---

## Step 1 — Set up Supabase (in your browser)

1. Go to [supabase.com/dashboard](https://supabase.com/dashboard) and create a new project.
2. Open **SQL Editor → New query**.
3. Copy the entire contents of `supabase/schema.sql`, paste it, and click **Run**.
4. Go to **Authentication → Users → Add user** and create your private host/admin email and strong password.
5. Go to **Project Settings → API** and copy:
   - **Project URL**
   - **anon / publishable key**
   - **service_role key** *(keep private — never paste into HTML/JS or GitHub!)*

---

## Step 2 — Upload this folder to a private GitHub repository

Upload the contents of `freshers-crown-web` to a **private** GitHub repo (`.gitignore` is already included so secrets won't be committed).

---

## Step 3 — Deploy on Vercel

1. Go to [vercel.com](https://vercel.com) → **Add New → Project** and import your private GitHub repository.
2. **Framework Preset**: leave as **Other** (Build Command empty, Output Directory empty).
3. Under **Environment Variables**, add these 5 variables:

   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_OR_PUBLISHABLE_KEY
   SUPABASE_SERVICE_ROLE_KEY=YOUR_SERVER_ONLY_SERVICE_ROLE_KEY
   ADMIN_EMAIL=your-host-email@example.com
   NEXT_PUBLIC_EVENT_TITLE=FRESHERS' NIGHT 2026
   ```

4. Click **Deploy**.

---

## Step 4 — Run your event

1. Open `https://YOUR-SITE.vercel.app/admin/login` and sign in with your `ADMIN_EMAIL` account.
2. Add **exactly 4 Mister** and **4 Miss** finalists (optional public HTTPS photo URLs).
3. Click **Generate 40 codes** — copy or print them right away (they are shown only once).
4. Click **Open voting** and share `https://YOUR-SITE.vercel.app` with voters.
5. Use **Refresh results** inside the dashboard to view private vote counts.
6. After voting, click **Close voting**.
7. Click **Announce winners** (refuses ties or 0-vote categories) so voters can see the winners at `/results`.

---

## Structure

- `index.html` — Landing page (`/`)
- `vote.html` — Voter ballot page (`/vote`)
- `results.html` — Public winner reveal (`/results`)
- `admin/login.html` — Host login (`/admin/login`)
- `admin/dashboard.html` — Private host dashboard (`/admin/dashboard`)
- `404.html` — Not found page
- `assets/css/style.css` — Dark/gold theme styles (responsive + print support for codes)
- `assets/js/common.js` — Safe DOM/fetch helpers
- `api/` — Zero-dependency Vercel Serverless Functions (service-role key stays strictly server-side)
- `supabase/schema.sql` — Database tables, RLS, and atomic one-time voting function
- `vercel.json` — Clean URLs and security headers

---

## Security Notes

- The browser **never** receives `SUPABASE_SERVICE_ROLE_KEY`.
- Admin sessions are stored in an `HttpOnly`, `SameSite=Lax`, `Secure` (on HTTPS) cookie and verified against `ADMIN_EMAIL` on every admin request.
- Public endpoints never return vote counts.
- All dynamic values are rendered with `textContent` and URLs are checked to allow only `http://` or `https://`.
