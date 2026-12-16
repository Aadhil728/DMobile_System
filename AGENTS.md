# AGENTS.md - DMobile POS & Stock

Working notes for anyone (human or AI agent) changing this project.
**Rule: update this file at the end of every task** - add a line to the Task log, and fix any section that changed (data model, endpoints, decisions, roadmap).

## 1. What this is
A point-of-sale, stock and repair-ticket system for one mobile-phone shop in **Sri Lanka**. Sells phones, accessories and repair services.
- Currency is **LKR** only (`src/utils/money.js` -> `LKR 329,700.00`).
- **No tax.** `TAX_RATE` defaults to 0 on the server. Do not add tax UI.
- Single shop, single branch. Roles: `admin`, `manager`, `cashier`, `technician`.

## 2. Stack
- Frontend: React 19, Vite 7, **Tailwind v4** (`@tailwindcss/vite`), `@phosphor-icons/react`, `@zxing/browser` + `@zxing/library` (camera barcode reading), `vite-plugin-pwa` (service worker + manifest). Charts are hand-rolled SVG (`src/components/charts.jsx`). No router library: **clean URLs via the History API** (`src/router.js`: `navigate`, `useLocation`, a global click handler that turns same-site `<a href>` into client-side navigation). Staff app = `/admin/<page>` (dashboard, pos, sales, orders, products, repairs, settings); public website = `/`, `/shop`, `/product/<id>`, `/cart`, `/checkout`, `/track`, `/repair`, `/about`. Old `/#/...` links are rewritten once at startup (`migrateLegacyHash`). Hosts must serve `index.html` for unknown paths (Express fallback and the Vercel rewrite in `vercel.json` do).
- Backend: Express 5, `pg`, `zod`, `bcryptjs`, JWT in an httpOnly cookie (`dmobile_session`, 12h, or 30 days with "Keep me signed in").
- Database: PostgreSQL. Migrations are plain SQL in `server/migrations`, applied in order (001-010; 010 turns Row Level Security on for every table - add it to new tables too).
- Vite proxies `/api` and `/uploads` to the API on port 4000.

## 3. Run it
```
npm run dev:api     # API on :4000 (node --watch)
npm run dev         # frontend (Vite)
npm run db:migrate  # apply new SQL migrations
npm run db:seed     # first admin user
npm run db:seed:demo  # demo catalogue/repairs/sales - ONLY works on an empty catalogue
npm run build       # production build; always run after changes
npm run serve       # build, then the API serves the built app + API on ONE port (4000) - this is the PWA/production mode
npm run db:reset-demo            # go-live: DRY RUN of wiping demo data (add `-- --yes` to really delete; keeps users + settings)
npm run db:add-user -- <email> <role> "<Name>"   # staff login from the command line (password asked)
```
Secrets live in `.env` (DB URL, JWT secret, admin password). **Never print or commit them.** The admin password is not the example default.

## 4. Folder map
```
server/
  index.js            app wiring, /uploads, error handler
  db.js, lib.js       pool; money/stock/image helpers, tax rate
  notifications.js    notify() + audience rules per type
  middleware/auth.js  requireAuth, requireRole
  routes/             auth, products, repairs, sales, units, notifications, settings, orders, public
  migrations/         001..009 .sql
  orders.js           reservation maths shared by orders + public routes
  scripts/            create-database, migrate, seed, seed-demo
  uploads/            product images + shop logo (served at /uploads)
src/
  App.jsx             shell, routing, dialogs state, data loading (products/repairs/sales)
  api.js              fetch wrapper for every endpoint
  index.css           Tailwind @theme tokens, animations
  ui.js               shared class recipes (btn, field, card, ...)
  shop.js             default shop profile (overridden by Settings)
  store/              the PUBLIC e-commerce website (see 8c): StoreApp, StoreContext (cart, catalogue, hash router), parts (header/footer/card), pages (Home, Shop, About), ProductPage, Checkout (Cart + Checkout), Track, Repair
  components/         pages + shared pieces (see below)
  utils/              money, sales (netSales etc.), shop/stockLimit/notifications contexts
```
Key components: `DashboardOverview`, `PosRegister`, `SalesPage`, `ProductManagement`+`ProductModal` (variants), `RepairTickets`+`RepairModal`, `SettingsPage`, `ReceiptDialog` (Receipt, RefundSlip), `RefundDialog`, `BarcodeScanner` (CameraView + ScannerDialog), `NotificationBell`/`NotificationPanel`, `DataTable`/`TableToolbar`, `StatusSelect`, `SearchableSelect`, `DatePicker`, `ImageDropzone`, `Thumb`.

## 5. Conventions
- **Styling: Tailwind classes only.** The old CSS files are gone. Colours: ink `#111315`, gold `#ca8a04`, white page background (`paper`), `soft #f5f5f6`, `line`, `muted`. Navy was tried and rejected - stay black + gold.
- Font: **Figtree** everywhere, including numbers (`tabular-nums`). Body 15px. Table cells 12px, headers 10.5px. **No `font-semibold`** anywhere except the status pills and stock pills (user wants 600 there). Do not use gold focus rings/glow; focus = gold border only.
- Reuse components: dropdowns use `SearchableSelect` (supports `allowCustom`), dates use `DatePicker`, tables use `DataTable`, image upload uses `ImageDropzone`. Thumbnails use `Thumb`.
- Tables follow an Apple-style look (no grey header band, hairline row separators, tinted hover).
- Pill labels are UPPERCASE, 10.5px, backgrounds at 50% opacity.
- Sidebar is open on every page except POS (collapsed by default); manual toggle resets on page change.
- Editing files with Python on Windows: **always `open(p, encoding='utf8')`** or `·` and `—` get corrupted.
- Always run `npx vite build` after edits. Build passing does not catch runtime errors (e.g. a missing `useShop()`); check key screens in a browser.

## 6. Data model (PostgreSQL)
- `users` (role enum), `products` -> `product_variants` (one sellable SKU per colour/storage, own barcode/price/cost/image), `product_options` (option names like Storage, Colour).
- **Stock is derived**: SUM of `stock_movements.quantity` per variant. Movement types: opening, purchase, sale, return, adjustment. Never store a stock count column.
- `sales` (`sale_number` is the order number, shown `#DM-n`; `status` stays `completed`), `sale_items`, `payments` (method: card/cash/split).
- `sale_returns` (`#RF-n`), `sale_return_items` - refunds, derived on top of sales.
- `repair_tickets` + status log (7 statuses).
- **`inventory_units`** (one row per physical IMEI-tracked phone): `imei` UNIQUE, `variant_id`, `status` (`available` = in stock, `sold`, `returned` = taken out of stock / returned but not resellable), `sale_item_id`, `cost_price`, `received_at/by`. `sale_items.imei` copies the IMEI onto the sale line.
- `whatsapp_orders` (`order_number` shown `#WA-n`; `source` manual|link; `status` new|confirmed|ready|completed|cancelled; fulfilment pickup|delivery, address, delivery_fee, `sale_id`) + `whatsapp_order_items`. **Reservation is derived, not stored**: units held = SUM of items on `confirmed`/`ready` orders. Product API variant `stock` is now **sellable** (`onHand - reserved`); `onHand` and `reserved` are also returned (the product form edits `onHand`).
- `notifications`, `notification_reads` (per-user read state), `settings` (key/value; keys `shop`, low-stock threshold).
- Deleting a product only hides it (keeps sales history).

## 7. API (all under /api, cookie auth)
- `auth`: POST login, POST logout, GET me.
- `products`: GET, POST, PUT /:id, DELETE /:id (admin/manager write).
- `repairs`: GET, POST, PUT /:number, PATCH /:number/status, DELETE /:number.
- `units`: GET /lookup?imei= (any signed-in user).
- `sales`: GET (with `refunded`, `refunds[]`, per-item `returned`), POST (server prices everything, checks stock, locks rows), POST /:number/refunds (admin/manager).
- `notifications`: GET, POST /read-all, POST /:id/read, GET/PUT /settings (low-stock level).
- `orders` (admin/manager/cashier): GET, POST (`reserve` true -> `confirmed`, else `new`), PUT /:id, PATCH /:id/status (new->confirmed/cancelled, confirmed->ready/cancelled/new, ready->confirmed/cancelled, cancelled->new). `completed` is only set by a POS sale carrying `orderId`.
- `public` (NO auth; 8c): GET /catalogue (published products; every variant with options, `max`, `soldOut`), POST /orders (limit 5 per IP per 10 min, honeypot field `website`, server prices, no reservation until staff Confirm), GET /orders/track?number=&phone= (limit 20; phone must match last 9 digits, same 404 for wrong number or wrong phone), POST /repairs (limit 4; creates a `received` repair ticket, IMEI `Not given`, due +3 days, `repair_new` notification).
- `settings`: GET /shop, PUT /shop (admin/manager; logo stored as a file in uploads).

## 8. Features and key decisions
- **IMEI tracking (per product, "Track each phone by IMEI" switch, default OFF):** tracked variants hold a list of IMEIs instead of a stock number. Stock stays `SUM(stock_movements)`: receiving a unit writes +1 `purchase`, selling -1 `sale`, restocked refund +1 `return`, removing an IMEI -1 `adjustment`, each pointing at the unit via `inventory_unit_id`. Product form: IMEI chips per variant (type / paste a list / scan; the camera adds to the highlighted variant), variant barcode optional (a `SKU-xxxx` is generated). Refused: duplicate IMEI on the form, in another product, already sold (refund that sale first), malformed (6-30 letters/digits/dashes); a 14-16 digit IMEI with a bad Luhn checksum is added with a warning. Turning tracking ON for an existing product sets stock = number of IMEIs entered; turning it OFF is refused while units are in stock. A written-off (`returned`) IMEI can be received again. **POS:** tapping a tracked variant opens the IMEI picker (auto-adds if only one unit is left); scanning/typing an IMEI adds that exact unit; each unit is its own cart line (no quantity stepper); the server locks the unit rows and refuses an IMEI that is no longer available (409). Receipts and refund slips print `IMEI ...`; Sales search matches IMEIs. Refunding a tracked item puts that same IMEI back in stock (restock ticked) or parks it as `returned`. **Warranty lookup:** `GET /api/units/lookup?imei=` (status, product, sale number/date/customer); the repair form shows "Sold by us ... N days ago" / "In our stock" / "Not bought from this shop" as soon as an IMEI is entered.
- **WhatsApp orders** (`OrdersPage`, `OrderForm`, `PublicOrder`, `utils/whatsapp.js`): staff log an order from a chat ("Reserve the stock now" ticked by default) or customers order from the public website (`/`, see 8c) (arrives as `new`, no stock held). Confirmed/ready orders keep stock aside so the POS cannot sell it (409 "N reserved for WhatsApp orders"). Statuses move forward with one button; "Message on WhatsApp" opens a `wa.me` link with a pre-filled text per status (Sri Lanka 0 -> 94). **Take payment** loads the order lines into the POS cart (IMEI phones get the oldest in-stock IMEIs, cashier can swap), shows a "Paying for WhatsApp order" banner, and the sale sends `orderId` so the order becomes `completed` with the sale number. Delivery fee is recorded on the order only, collected separately (not a POS line). Technicians cannot see orders. New orders create a `whatsapp` notification and a sidebar badge. NOT connected to the real WhatsApp Business API (no webhook): intake is manual entry + the public link only.
- **Variants:** each colour/storage combo is its own SKU. Option names are free (Storage, Colour, Model, Length...). Scanning a variant barcode in POS adds that exact SKU.
- **POS:** search + barcode/IMEI enter-to-add, category chips, cart with stock-capped quantities, % or fixed discount, Card/Cash/Split, cash quick buttons (1,000/2,000/5,000/10,000), hold sale (browser only, lost on refresh), receipt with print (80mm).
- **Dashboard:** KPIs, sales trend, payment donut, top products, repair pipeline, stock health, recent sales. Built from `netSales()` - sales with refunds removed.
- **Refunds:** admin/manager only, from Sales -> open receipt -> "Refund items". Pick items/quantities, Card or Cash, a reason, and whether to restock (untick for faulty items). Line refund = line total x (sale total / subtotal) x qty/line qty, so discounts are shared proportionally; when everything is returned the last refund is the exact remainder. Server validates remaining quantity (409). Sale keeps `completed`. **Reports net refunds on the original sale's date** (not the refund date). Refund creates a `refund` notification; slip `#RF-n` is printable.
- **Notifications:** bell in each page header (no sidebar item). Types: low_stock, out_of_stock, sale, repair_new/status/ready/due/overdue, refund, whatsapp (nothing creates these yet). Role-based audience in `server/notifications.js`. Read state per user. Frontend polls every 15s and toasts other people's actions. One global low-stock level (default 3), editable in the bell panel and in Settings. Old notifications purged after 60 days.
- **Settings:** shop logo, name, tagline, address, phone, WhatsApp, receipt footer/note, low-stock level, live receipt preview. Admin/manager only.
- **Camera scanning:** `components/BarcodeScanner.jsx` reads EAN/UPC/Code128/Code39/ITF/QR/DataMatrix with ZXing (bundled, works in every browser, no CDN). `CameraView` is the live feed (rear camera by default, Switch camera button, beep + vibrate, same code ignored for 1.5s). `ScannerDialog` wraps it: **POS** uses continuous mode (each scan adds the exact variant, shows added / not found / out of stock / stock limit, camera stays open until Done); **repair form** IMEI field uses single mode (closes after one scan). **Product form** shows the camera inline (Start/Stop camera); scans fill the first empty variant barcode or start a new variant, refuse codes already on the form or already in the catalogue (barcodes are unique in the DB), and warn when a 14-16 digit code fails the IMEI checksum (`utils/barcode.js` `checkImei`). USB/Bluetooth scanners still work (they type into the search/IMEI boxes). The camera only works on `https://` or `localhost` - plain `http://<LAN-ip>` is blocked by browsers.
- **Images:** drag & drop, compressed client-side to 640px WebP/JPEG. `saveImage/deleteImage` in `server/lib.js` store them in **Supabase Storage** (public bucket `uploads`, auto-created; DB holds the full https URL) when `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` are set, otherwise on disk in `server/uploads` (DB holds `/uploads/<name>`). Both forms can coexist; `deleteImage` handles either. `npm run storage:migrate` moves local files to Supabase. The service key is server-only.

## 8b. PWA (installable app)
- `vite.config.js` configures `vite-plugin-pwa` (generateSW, `registerType:'prompt'`): manifest (name DMobile, standalone, theme `#111315`, 3 icons incl. maskable, shortcuts to POS/Repairs/Sales), precached app shell, `navigateFallback` to index.html (denies `/api`, `/uploads`). **`/api/*` is NetworkOnly - business data is never cached** (a stale stock/total is worse than an error). `/uploads` CacheFirst, Google Fonts cached.
- Icons/logo live in `public/` (`logo.jpeg`, `icon-192/512.png`, `icon-maskable-512.png`, `apple-touch-icon.png`, `favicon.png`) - generated from the shop logo. Default shop logo path is `/logo.jpeg` (old `/UI%20Design/Logo.jpeg` is mapped automatically).
- `src/utils/pwa.jsx` (`PwaProvider`, `usePwa`): online state, install prompt (`canInstall`, `install()`), iOS detection, "update ready". `components/PwaBar.jsx` shows the offline banner and "New version - Update now" (never auto-reloads mid-sale). The service worker only registers in production builds.
- Offline: the app shell opens offline, but sales/edits need the server. `api.js` turns network failures into `status 0` errors ("You are offline..."); a failed session check no longer logs the user out - it shows "Cannot reach the server - Try again".
- Phones: bottom nav gets a **More** sheet (Settings, Install, Sign out - these were unreachable on phones before); safe-area insets for notch/home bar; inputs forced to 16px on touch screens (stops iOS zoom on focus); tap highlight/double-tap-zoom off; `viewport-fit=cover`.
- Production server: `server/index.js` serves `dist/` + SPA fallback when `dist/index.html` exists; `sw.js`, `manifest.webmanifest`, `index.html` are sent `no-cache`.
- **Deploying for phones needs HTTPS** (browsers only allow install, service worker and camera on https or localhost). Put it behind a TLS proxy / tunnel, and set `COOKIE_SECURE=true` and `APP_ORIGIN=https://your-domain` in `.env`, plus `TRUST_PROXY=1` behind one proxy (otherwise every customer shares the website's rate limit). Full checklist: `GO-LIVE.md`.

## 8c. Public website (e-commerce storefront)
- Lives in the same app/server, no login: `/`. Routes: `/` (home), `/shop?cat=&brand=&q=&sort=`, `/product/<productId>`, `/cart`, `/checkout`, `/track`, `/repair`, `/about`. Old `#/store...` and `#/order` links are redirected. Guest checkout only; **no online payment** - cash on delivery / pay at the shop, staff confirm on WhatsApp.
- Catalogue = products with `publish` ON (the "WhatsApp e-commerce storefront" switch on the product form) and active. Product page picks variants by option chips (Storage, Colour...) and jumps to an in-stock combination; sold-out values are struck through. Basket is in `localStorage` (`dmobile.cart.v1`); sold-out/removed items block checkout. Last order is remembered for the tracking page (`dmobile.lastorder.v1`).
- Checkout creates a `whatsapp_orders` row (`source link`, `new`) -> Orders page badge + bell. Delivery fee is NOT charged online ("we confirm the fee on WhatsApp"). Tracking shows Received / Confirmed / Ready or Out for delivery / Completed. Repair booking creates a normal ticket for the technicians.
- Shop name, tagline, logo, WhatsApp, phone, address come from Settings; the footer and Contact page hide what is empty. Marketing copy (hero line, "Wide range", perks) is placeholder - owner should review. Category chips come from the product `category` field (demo data is all "Other").
- SEO is limited: hash URLs, client-rendered, so search engines see little. If SEO matters, the storefront needs real URLs + server rendering.

## 9. Open items / roadmap
- Shop address, phone, WhatsApp are blank - owner must fill in Settings; logo is a placeholder. Demo data (8 products, 314 sales, 7 repairs, incl. #DM-315) is still in the database until the owner runs `npm run db:reset-demo -- --yes` (see `GO-LIVE.md`).
- Staff accounts/roles management page: **skipped by the owner for now** (users are created in the DB).
- Camera scanning is only tested with a simulated camera feed (QR codes) - try real 1D barcodes (EAN-13/Code128) on a real device. Serve the app over HTTPS before using phones/tablets on the shop network.
- WhatsApp Business API webhook (auto-intake of chat messages) - needs a Meta Business account. The website must be on a public HTTPS host for customers to use it. Website ideas not built: customer accounts, online payment, delivery fee by district, SEO-friendly URLs, product image galleries beyond product + variant photos, shop opening hours.
- Repair parts taken from stock; held POS sales that survive refresh; dialogs closing on page change (dialog state lives in `App.jsx`).
- Receipt number prefix `#DM-` is not editable.
- Old demo/test sales (e.g. #DM-315) are still in the Sales list - owner has not decided to remove them.
- Drag-to-dismiss / exit animations (needs a spring library) not done.

## 10. Task log (newest last)
- UI polish: status dropdown pill, icon actions, thumbnails, DatePicker, thinner fields.
- Image drag & drop + persisted images; real POS register; LKR; dashboard rebuilt with charts; backend + PostgreSQL connected (auth, products, repairs, sales).
- Product variants, professional receipt with logo, Sales & reports page, Apple-style pass, tables restyle, full Tailwind migration, black+gold palette restored, full-width layout.
- Notifications system (bell, panel, toasts, role-based, low-stock level) - migration 005.
- Settings page (shop details, receipt text, logo, low-stock level).
- Typography tweaks: semibold -> normal, all font sizes -1px, table text smaller, pagination "Rows per page" on the right.
- **Refunds / returns** - migration 006, `POST /api/sales/:number/refunds`, `RefundDialog`, `RefundSlip`, Sales page refund columns/CSV, net figures on dashboard, `refund` notification. Tested: API (permissions, over-refund 409, exact remainder), UI refund flow, slip, Daily summary refunds column, notification. Not tested: printing the slip.
- Created this AGENTS.md.
- **Camera barcode scanning** - `BarcodeScanner.jsx`, `utils/barcode.js`; Scan button in POS search bar, Scan button on repair IMEI field, live camera in product form; IMEI checksum + duplicate-barcode warnings; removed the fake "Simulate QR scan" and sample recent scans. Fixed a React dev-mode double-mount race that froze the feed after the first scan. Tested with a simulated camera: POS add / unknown code / out-of-stock limit, product form add / bad IMEI / duplicate refusal, repair IMEI fill. Not tested: a real camera, real 1D barcodes, torch.
- **PWA / phone compatibility** - installable app (manifest, service worker, icons, shortcuts), offline app shell + offline banner, update prompt, install button (sidebar + More sheet, iOS instructions), mobile More sheet (Settings/Sign out were unreachable on phones), safe-area + 16px inputs, server serves the built app on one port (`npm run serve`), logo moved to `public/`. Tested on a production build: service worker active, manifest valid (3 icons, standalone), install prompt fired, offline reload shows app shell + banner + "Cannot reach the server", Try again recovers, More sheet and Settings navigation at phone width. Not tested: a real phone, iOS Safari, Lighthouse score, HTTPS.
- **IMEI per unit** - migrations 007 (extends `inventory_units`, `sale_items.imei`) and 008 (switch off the old meaningless `imei_tracked=true` on existing products so they stay sellable; seed-demo no longer sets it). Server: `syncUnits` in products.js, unit locking + per-unit sale lines in sales.js, restock/park on refund, `routes/units.js`. Frontend: IMEI chips in `ProductModal`, `UnitPicker` + IMEI scan/type in `PosRegister`, IMEI on receipts, repair-form warranty lookup. Tested end to end (API: create tracked product, refuse missing/duplicate/sold IMEI, 2-unit sale, refund restock + faulty, lookup, edit add/remove, untrack refused; browser: unit picker, IMEI typed into search, receipt, product form chips, server error on a sold IMEI, repair lookup). Not tested: camera-scanning an IMEI into the tracked form (the scanner path is the same code as before), a real phone.
- **WhatsApp orders** - migration 009, `routes/orders.js`, `routes/public.js`, `server/orders.js`, Orders page + form + detail, public storefront `#/order`, POS "Take payment" conversion, stock reservation, `wa.me` messaging, sidebar badge. Tested: API (public order, honeypot 400, over-availability 409, confirm reserves, POS blocks reserved stock, sale with `orderId` completes order, double-pay 409, cancel releases, invalid transitions 409); browser: log order (pickup/delivery, qty cap), detail dialog, Take payment -> POS -> sale #DM-327 -> order completed, public page order -> live badge/row on staff side -> Confirm. Fixed: status PATCH 500 (`$2::varchar`), row click opens detail, 1-column public catalogue on phones. Not tested: 429 rate limit, real phone, HTTPS, real WhatsApp message delivery.
- **Public e-commerce website** - `src/store/*`, extended `routes/public.js` (catalogue with options + sold-out variants, order tracking, repair booking, per-bucket rate limits), root route `/` now shows the website (staff use `#/dashboard`; PWA start_url updated), removed the old `PublicOrder.jsx`. Tested in a browser: home, shop, product page variant picking (128GB Black = LKR 299,700), basket, checkout at phone width -> order #WA-8 arrived in the system with bell notification, tracking (auto-filled, wrong phone refused), repair booking -> ticket #REP-9 + notification, repair rate limit 429. Not tested: real phone/HTTPS, search filter + brand chips in a browser, About page with real contact details, screen readers.
- **Go-live prep** - `GO-LIVE.md` (backup, .env, reset, shop setup, HTTPS options, post-launch checks), `server/scripts/reset-demo.js` (dry run by default, `--yes` truncates business tables with RESTART IDENTITY, keeps users + settings), `server/scripts/add-user.js` (staff login CLI), `TRUST_PROXY` env (`app.set('trust proxy')`, needed for per-customer rate limits behind a proxy), website "shop is getting ready" state when the catalogue is empty. Tested: reset dry run (counts), add-user (typed + piped password), empty-database screens via faked empty API responses (website home/shop, dashboard, POS, sales, products, repairs, orders all render with no errors). **NOT run: `--yes` reset** (owner must confirm), real HTTPS, backup/restore.
- **Pushed to GitHub** - repo `https://github.com/Aadhil728/DMobile_System` (branch `main`). `.gitignore` excludes `.env`, `node_modules`, `dist`, `server/uploads`, `.playwright-mcp`, `.claude`, `*.dump`. `.env.example` had REAL local values (DB password, JWT secret) - replaced with placeholders before the first commit and scanned staged files for the real values (none). Netlify note: it only hosts the static frontend; the Express API + PostgreSQL need a separate host (Render/Railway/Fly + Neon/Supabase), and `/api` + `/uploads` must be proxied or the login cookie breaks across origins.
- **Supabase prep** - `SUPABASE.md` (Supabase used only as hosted PostgreSQL: Session pooler URL, migrate + seed, host env vars), `server/db.js` auto-enables SSL for non-localhost hosts (`DATABASE_SSL=true|false`, optional `DATABASE_SSL_CA`), migration 010 (RLS ON for all 22 tables, no policies, so the public anon key sees nothing; the app connects as owner and is unaffected - verified locally). Not done / not tested: an actual Supabase project, Supabase Storage for images (uploads still go to `server/uploads`, lost on most hosts' redeploys).
- **Supabase Storage for images** - `server/lib.js` (`storeBuffer`, `saveImage`, `deleteImage`, `storageMode`; plain `fetch`, no new dependency; legacy JWT keys sent as apikey+Bearer, `sb_secret_` keys as apikey only), `scripts/migrate-uploads.js` (`npm run storage:migrate`), server now reads `PORT` (then `API_PORT`), `DATABASE_POOL_MAX`. Tested against a FAKE local Storage server (bucket create + duplicate tolerated, upload, delete, both key styles, bad type 400, local-disk fallback unchanged). NOT tested against real Supabase - first real run: check the startup log line, upload a product image, and confirm it opens in a private window.
- **Vercel deploy prep** - `VERCEL.md` (exact steps), `vercel.json` (Vite static build to `dist`, rewrite `/api/*` -> `api/index.js`, daily cron `/api/cron/scan` at 01:30 UTC), `api/index.js` (exports the Express app), `server/index.js` now `export default app` and only calls `listen`/timers when `VERCEL` is unset, new `GET /api/cron/scan` (needs `Authorization: Bearer $CRON_SECRET`). Vercel must use Supabase's TRANSACTION pooler (6543) + `DATABASE_POOL_MAX=3`; migrations run from a PC via the SESSION pooler. Tested locally by loading `api/index.js` as the handler with `VERCEL=1` (health 200, public 200, protected 401, cron 401 without / 200 with secret). NOT tested on real Vercel. Hobby plan forbids commercial use -> shop needs Pro.
- **Clean URLs (no more `#`)** - `src/router.js`, `App.jsx` (`usePageFromPath`, public unless path starts with `/admin`), `store/StoreContext.jsx` (`parseLocation`, `href()` returns `/shop...`), `vercel.json` SPA rewrite (after the `/api` rewrite), PWA start_url/shortcuts -> `/admin/...`, legacy hash links redirected. Tested in a browser on the production build: store links navigate without page reload, back/forward, deep links (`/product/<id>`, `/admin/pos`) via the server fallback, legacy `/#/store/shop?cat=Other` -> `/shop?cat=Other`, `/#/order` -> `/shop`, `/#/pos` -> `/admin/pos` (login then lands there), refresh keeps the page. NOT tested on real Vercel (relies on the rewrite). Installed PWAs on the old start_url update when the new service worker is accepted.
- **Health detail + icon-only phone nav** - `/api/health` failure now also returns a scrubbed `detail` (no URLs) to diagnose hosting DB errors; the phone bottom bar shows icons only (labels stay as title/aria-label). Vercel DB was returning XX000 from `/api/health` - check `DATABASE_URL` (Transaction pooler, user `postgres.<ref>`, port 6543) and that the Supabase project is not paused. Build passes; not browser-tested.
- **Website footer** - `store/parts.jsx` Footer is now dark (ink) with a perks strip (genuine products, repairs, WhatsApp orders, pay on delivery), 4 columns (brand + WhatsApp button, Shop, Support, Visit/call), and a bottom bar: copyright, 'Developed by Aara Creations', Staff sign in. Checked at desktop width in a browser; phone width only partly seen.
- **Scanner beep control** - `BarcodeScanner.jsx`: a code must be read twice in a row before it counts (no one-off misreads), the same code held in view is ignored until it has been out of view for 3s (was 1.5s), and a Sound on/Muted button on the camera view (saved per device in localStorage `dmobile.scan.sound`; muted still vibrates). Build passes; not tested with a camera.
