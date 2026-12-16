# DMobile PostgreSQL setup

PostgreSQL 18 is installed locally at `C:\Program Files\PostgreSQL\18` and its Windows service is running.

1. Copy `.env.example` to `.env`.
2. Replace `YOUR_POSTGRES_PASSWORD` with the password selected during PostgreSQL installation.
3. Replace `JWT_SECRET` with a long random value.
4. Replace `SEED_ADMIN_PASSWORD` with a secure initial password.
5. Run:

```powershell
npm.cmd run db:create
npm.cmd run db:migrate
npm.cmd run db:seed
npm.cmd run dev:api
```

The API health endpoint is `http://localhost:4000/api/health`.

The frontend remains available through:

```powershell
npm.cmd run dev
```

## Database model

- `users`: staff accounts and roles
- `categories`: reusable product categories
- `products`: catalogue, barcode, pricing and IMEI tracking rules
- `inventory_units`: individually tracked IMEI or serial-number stock
- `stock_movements`: immutable stock ledger
- `customers`: customer and receipt contact details
- `sales` and `sale_items`: transaction headers and lines
- `payments`: cash, card and split-payment records
- `audit_logs`: sensitive-operation history

Do not commit `.env`. Production should use a managed secret store and HTTPS-only secure cookies.

## Running the app (API + frontend)

Run both in separate terminals:

```powershell
npm.cmd run dev:api   # API on http://localhost:4000
npm.cmd run dev       # frontend on http://localhost:5173 (proxies /api and /uploads to the API)
```

Sign in with `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` from `.env`.

Optional sample data (only works on an empty catalogue): `npm.cmd run db:seed:demo`
adds 8 products, 7 repair tickets and 30 days of sales so the dashboard has something to show.

Product images are saved to `server/uploads/` (git-ignored). Back this folder up with the database.
