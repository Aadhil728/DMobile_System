# Using Supabase with DMobile

## What Supabase does here
Supabase gives you a **hosted PostgreSQL database** (plus file storage). DMobile keeps its own login, roles and Express API, so you use Supabase **only as the database**:

| Part | Where it runs |
|---|---|
| Database (all shop data) | **Supabase** |
| API + login (`server/`) | A Node host (Render, Railway, Fly.io...) or your own computer |
| Website + admin screens | Netlify, or served by the same Node host |

Do **not** use Supabase Auth or its auto-generated API. The app does not need the `anon` / `service_role` keys, so never put them in this project.

## Step 1 - Create the project
1. https://supabase.com -> New project. Pick the region closest to Sri Lanka (**Singapore, ap-southeast-1**).
2. Set a strong **database password** and save it (a password manager). You cannot read it again later, only reset it.

## Step 2 - Get the connection string
Project -> **Connect** -> *Connection string* -> **Session pooler** (works over IPv4, which most hosts and home networks need). It looks like:

    postgresql://postgres.<project-ref>:<YOUR-PASSWORD>@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres

- If the password contains `@ : / # ? %`, URL-encode it (`@` -> `%40`), or choose a password with letters and digits only.
- The "Direct connection" is IPv6-only on the free plan - avoid it. Avoid the "Transaction pooler" (port 6543) too; the Session pooler is the safe match for this app's transactions.

## Step 3 - Point the app at it
In `.env` (never commit this file):

    DATABASE_URL=postgresql://postgres.<project-ref>:<PASSWORD>@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres

SSL is switched on automatically for any host that is not localhost (`server/db.js`). Optional, stricter: download the CA certificate from Project Settings -> Database -> SSL, save it somewhere safe and add `DATABASE_SSL_CA=C:\path\to\prod-ca-2021.crt`.

## Step 4 - Create the tables and the admin login
Run these once against the Supabase database (same commands as before, only the URL changed):

    npm run db:migrate     # creates every table; also turns Row Level Security ON (migration 010)
    npm run db:seed        # creates the admin from SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD in .env

Do **not** run `db:create` (Supabase already has the database) or `db:seed:demo` (you want a clean shop). Then add staff: `npm run db:add-user -- nimal@shop.lk cashier "Nimal Perera"`.

Check it worked: Supabase -> Table editor lists the tables, each marked "RLS enabled".

## Step 5 - Security (important)
Supabase exposes the `public` schema through an HTTP API that anyone holding the public `anon` key (it is visible in browsers) can use **unless Row Level Security is on**. Migration `010_row_level_security.sql` turns RLS on for every table with no policies, so that API returns nothing. The Express server connects as the owner (`postgres`), which RLS does not restrict, so the app is unaffected.
If you ever add a new table in a later migration, add `ALTER TABLE <name> ENABLE ROW LEVEL SECURITY;` to it.
Supabase -> Project Settings -> API: you can also **disable the Data API** entirely, since this app does not use it.

## Step 6 - Host the API
The API needs these environment variables on its host (copy from `.env`, never into the repo):
`DATABASE_URL`, `JWT_SECRET`, `COOKIE_SECURE=true`, `APP_ORIGIN=https://<your site address>`, `TRUST_PROXY=1`, `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` (images). The server uses the host's `PORT` automatically (falls back to `API_PORT`, then 4000).
Start command: `npm run serve` (serves website + admin + API from one address - the simplest setup, and it avoids cross-site cookie problems). If the frontend is on Netlify instead, Netlify must proxy `/api` and `/uploads` to the API host.

## Step 7 - Product images and the shop logo (Supabase Storage - built in)
Images are stored in a **public Supabase Storage bucket** and the database keeps the image's web address. This is switched on when two values are set on the API (in `.env` locally, in the host's settings online):

    SUPABASE_URL=https://<project-ref>.supabase.co
    SUPABASE_SERVICE_ROLE_KEY=<secret key>

- Find them in Supabase -> Project Settings -> **API Keys** (and the URL under Data API / General). Use the **secret** key (`sb_secret_...`) or the legacy `service_role` key. It bypasses all security, so it lives **only on the API server** - never in the website code, GitHub, or screenshots.
- You do **not** create the bucket: the server creates a public bucket called `uploads` (change with `SUPABASE_BUCKET`) the first time an image is saved. It only accepts png/jpeg/webp up to 2 MB.
- Start the API and look for the log line `Images are stored on: Supabase Storage (bucket "uploads")`. If it says `local disk`, the two values are missing.
- Leave both values empty to keep saving images on this computer (`server/uploads`) - good for local testing only.
- If you already added products with images locally, move them: `npm run storage:migrate` (uploads the files and rewrites the database; safe to run twice).
- Deleting or replacing a product image, or changing the logo, deletes the old file from the bucket.

## Good to know
- **Free plan pauses** a project after 7 days with no activity (the first request then fails until you resume it in the dashboard). A busy shop will not hit this; a test project might.
- **Free plan limits:** 500 MB database, no automatic backups. Back up anyway: `pg_dump "<DATABASE_URL>" -F c -f backup.dump`. Paid plans include daily backups.
- **Connections:** the app uses up to 10 pooled connections; fine for one shop. If Supabase reports "too many clients", set `DATABASE_POOL_MAX=5`.
- **Moving your current local data** is optional - you plan to wipe the demo data anyway. Starting clean on Supabase (steps 4 above) is the simplest.
- Rotate the database password in Supabase if it is ever pasted somewhere public.
