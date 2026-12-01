# Deploying on Vercel (+ email alerts and analytics)

The app is a standard Next.js project, so no Vercel config file is needed. Vercel detects Next.js and picks the build settings itself.

## 1. Supabase (one time, already done for the live site)

1. Supabase dashboard → your project → **SQL Editor** → paste and run `supabase/schema.sql`, then `supabase/seed.sql`.
2. **Authentication → Sign In / Providers** → turn off **Allow new users to sign up**.
3. **Authentication → Users → Add user** → enter the admin email + password (tick *Auto confirm*).
4. SQL Editor:
   ```sql
   insert into public.admin_users (user_id)
   select id from auth.users where email = 'admin@yourdomain.com';
   ```
5. **Project Settings → API**: copy the **Project URL** and the **anon / publishable key** for step 2.

Whenever `supabase/schema.sql` gains something new (for example the `traffic_summary` function used by the admin dashboard), run that part in the SQL Editor **before** deploying the code that uses it.

## 2. Vercel

1. https://vercel.com → **Add New → Project** → **Import Git Repository** → connect the GitHub account that holds the repo (`unlistedsharesltd-OptimisticIP/UnlistedLive`) → **Import**.
2. Framework preset: **Next.js**. Leave the build command, output directory and install command on their defaults.
3. Before clicking **Deploy**, open **Environment Variables** and add these. Applying them to all environments (Production, Preview, Development) is fine.

   | Key | Value |
   |---|---|
   | `NEXT_PUBLIC_SITE_URL` | `https://www.unlistedventures.com` (the final live domain) |
   | `NEXT_PUBLIC_SUPABASE_URL` | Supabase Project URL |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon / publishable key (never the `service_role` key) |
   | `RESEND_API_KEY` | see section 4 |
   | `RESEND_FROM_EMAIL` | see section 4 |
   | `ADMIN_NOTIFICATION_EMAIL` | inbox that should receive enquiries |
   | `NEXT_PUBLIC_WHATSAPP_NUMBER` | e.g. `919876543210` (digits only, with country code) |
   | `NEXT_PUBLIC_WHATSAPP_MESSAGE` | optional pre-filled message |
   | `NEXT_PUBLIC_GA_ID` | see section 5 |
   | `NEXT_PUBLIC_ENABLE_VERCEL_ANALYTICS` | `true` to turn on Vercel Web Analytics (also enable it under the project's **Analytics** tab) |

   The quickest way is to copy the values from Netlify: **Site configuration → Environment variables**. `SECRETS_SCAN_OMIT_KEYS` was Netlify-only, so leave it out.
4. **Deploy**. After that, every push to `main` redeploys production automatically, and other branches get preview URLs.
5. **Function region**: **Settings → Functions → Function Region** → pick the region closest to the Supabase project (Supabase shows it under **Project Settings → General**; for example Mumbai `bom1` for `ap-south-1`). Redeploy. Pages that hit the database then avoid a cross-world round trip.
6. Supabase → **Authentication → URL Configuration** → set **Site URL** to the live URL, and add the `*.vercel.app` URL under **Redirect URLs** if you will sign in to admin there.

`NEXT_PUBLIC_*` values are baked in at build time: after changing one, **Deployments → ⋯ → Redeploy**.

## 3. Moving the domain from Netlify

Do this in order, so the site is never down:

1. Deploy on Vercel first (section 2) and check the `https://<project>.vercel.app` URL: home, a share page, an enquiry, and the admin login.
2. Vercel project → **Settings → Domains** → add `unlistedventures.com` and `www.unlistedventures.com`. Make `www` the primary and let the bare domain redirect to it.
3. At the domain registrar, replace the Netlify records with the ones Vercel shows on that page. Normally these are:
   - `A` record, host `@` → `76.76.21.21`
   - `CNAME` record, host `www` → `cname.vercel-dns.com`

   If Vercel shows different, project-specific values, use those.
4. Wait for Vercel to show both domains as **Valid Configuration**. The SSL certificate is issued automatically.
5. Netlify: **Domain management** → remove the custom domain. Then **Build & deploy → Stop builds** (or delete the Netlify project), so a push to GitHub no longer builds on Netlify as well.

## 4. Enquiry emails (Resend)

Every enquiry is saved to the `leads` table first, then emailed to `ADMIN_NOTIFICATION_EMAIL`. If email fails, the lead is still saved and visible in `/admin/leads`.

1. Sign up at https://resend.com → **API Keys → Create API key** (permission: *Sending access*) → copy it into `RESEND_API_KEY`.
2. Pick a sender:
   - **Quick test (no domain needed):** `RESEND_FROM_EMAIL=Optimistic IP <onboarding@resend.dev>`. Resend only delivers this to the email address you signed up to Resend with, so set `ADMIN_NOTIFICATION_EMAIL` to that address.
   - **Production:** Resend → **Domains → Add domain** → add the DNS records it shows (SPF/DKIM) at your domain registrar → wait for *Verified* → set `RESEND_FROM_EMAIL=Optimistic IP <leads@yourdomain.com>`. You can then send to any inbox.
3. Redeploy on Vercel after changing the variables.
4. Test: submit the Contact form on the live site → check the inbox (and spam) and `/admin/leads`.

If no email arrives: Vercel project → **Logs** (filter on `Lead email failed`) shows Resend's reason; Resend → **Logs** shows each send attempt.

## 5. Visitor analytics

**Built-in dashboard (already working):** `/admin` shows page views, sources, countries and devices from the `page_views` table.

**Google Analytics 4 (free, already built in):**

1. https://analytics.google.com → **Admin → Create → Property** → add a **Web** data stream with your live URL.
2. Copy the **Measurement ID** (`G-XXXXXXXXXX`) into Vercel as `NEXT_PUBLIC_GA_ID` → redeploy.
3. Check **Reports → Realtime** while you browse the site.

**Vercel Web Analytics (optional):** set `NEXT_PUBLIC_ENABLE_VERCEL_ANALYTICS=true`, enable **Analytics** in the Vercel project, redeploy.

**Lead attribution (already built in):** `/admin/leads` and the CSV export show the `source` of every enquiry (e.g. `moneycontrol-expo`), so you can count which channel produced actual leads, not just visits.
