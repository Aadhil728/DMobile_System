# Deploying on Vercel + Supabase

Vercel serves the website/admin (static files from `npm run build`) **and** runs the Express API as a serverless function (`api/index.js`, rewritten from `/api/*` by `vercel.json`). Supabase holds the database and the images. Everything is on one address, so login cookies just work.

## 1. Supabase (once)
1. Create the project (Singapore). Save the database password.
2. **Connect** -> copy two connection strings (replace `[YOUR-PASSWORD]`; URL-encode special characters):
   - **Session pooler** (port 5432) - used from your own computer to create the tables.
   - **Transaction pooler** (port 6543) - used by Vercel (serverless needs it).
3. **Project Settings -> API Keys**: copy the project URL (`https://<ref>.supabase.co`) and the **secret** key (`sb_secret_...`).

## 2. Create the tables (from your computer, once)
PowerShell (does not touch your `.env`):

    $env:DATABASE_URL = "<SESSION pooler string>"
    npm run db:migrate
    $env:SEED_ADMIN_EMAIL = "admin@yourshop.lk"; $env:SEED_ADMIN_PASSWORD = "<a strong password>"; $env:SEED_ADMIN_NAME = "Store Administrator"
    npm run db:seed

In Supabase -> Table editor you should see the tables, all "RLS enabled".

## 3. Vercel
1. vercel.com -> **Add New -> Project** -> import the GitHub repo `DMobile_System`.
2. Leave the settings Vercel detects (Framework: Vite, Build: `npm run build`, Output: `dist`) - they come from `vercel.json`.
3. **Environment Variables** (add all, then Deploy):

| Name | Value |
|---|---|
| `DATABASE_URL` | the **Transaction pooler** string (port 6543) |
| `DATABASE_POOL_MAX` | `3` |
| `JWT_SECRET` | a long random value: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| `COOKIE_SECURE` | `true` |
| `TRUST_PROXY` | `1` |
| `APP_ORIGIN` | `https://<your-project>.vercel.app` (your Vercel address; change later if you add a domain) |
| `SUPABASE_URL` | `https://<ref>.supabase.co` |
| `SUPABASE_SERVICE_ROLE_KEY` | the secret key |
| `CRON_SECRET` | another long random value (protects the daily job) |

4. After the deploy: open `https://<your-project>.vercel.app/api/health` -> should say `"status":"ok"`. The shop is at `/`, staff sign in at `/#/dashboard`.

## 4. Check it works
- Sign in with the admin you seeded -> Settings (shop details, logo) -> Products -> add a product with an image -> open the image address in a private window.
- Place a test order on the website -> it shows under WhatsApp orders. Cancel it.

## Things to know
- **Hobby plan is for non-commercial use only** (Vercel's terms). A shop selling to customers needs the **Pro** plan.
- **Daily job:** serverless has no background timer, so due/overdue repair alerts and old-notification clean-up run once a day via Vercel Cron (01:30 UTC = 07:00 Sri Lanka). Low-stock alerts still fire instantly on every sale.
- **Spam limits** on the website are counted per server instance, so they are weaker than on a single server.
- **Images must be in Supabase Storage** (steps above): Vercel's disk is read-only.
- Redeploys happen automatically on every push to `main`.
