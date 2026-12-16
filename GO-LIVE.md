# Going live checklist - DMobile

Do these in order. Nothing here is automatic: each step is a decision for the shop owner.

## 1. Back up first
The reset in step 3 cannot be undone. Take a backup of the database (needs PostgreSQL's command-line tools):

    pg_dump "<your DATABASE_URL>" -F c -f dmobile-backup-YYYY-MM-DD.dump

Restore with `pg_restore -d <database> dmobile-backup-....dump`. Keep copies off this computer. Product and logo images are files in `server/uploads/` - back that folder up too.
Repeat the backup regularly once the shop is live (daily is sensible).

## 2. Secure the settings (`.env`)
- `JWT_SECRET` - a long random value (not the example). Changing it signs everyone out.
- `SEED_ADMIN_PASSWORD` - already not the example; keep it private. Change the admin password in the database if it was ever shared.
- `COOKIE_SECURE=true` and `APP_ORIGIN=https://your-domain` - once the site is on HTTPS.
- `TRUST_PROXY=1` - when behind a TLS proxy / tunnel (see step 5).
- Never commit `.env`.

## 3. Remove the demo data
Shows what would be deleted (nothing is changed):

    npm run db:reset-demo

When you are happy (and have a backup):

    npm run db:reset-demo -- --yes

This removes all demo products, stock, sales, refunds, repairs, website orders and notifications, and restarts sale/order/ticket numbers at 1. It **keeps** user logins and the shop settings (logo, name, address, receipt text, low-stock level).

## 4. Set up the shop
1. Sign in as admin -> **Settings**: shop name, tagline, address, phone, WhatsApp number, logo, receipt footer, low-stock level.
2. **Products -> Add product** for every item: category, brand, colours/storage as variants, price, cost, opening stock. Phones: switch on "Track each phone by IMEI" and enter the IMEIs. Leave "WhatsApp e-commerce storefront" ON for items that should appear on the website.
3. Staff logins (there is no staff page in the app yet):

       npm run db:add-user -- nimal@shop.lk cashier "Nimal Perera"

   Roles: `admin`, `manager`, `cashier`, `technician`. The password is asked for when you run it. Run it again for the same email to reset a password.
4. Do one real test sale and one refund, print a receipt on the 80mm printer, and place one test order on the website (then cancel it).

## 5. Put it on the internet (HTTPS)
Phones can only install the app, use the camera scanner and keep the login on **https://** (or localhost). Customers also need a public address for the website.

    npm run serve          # builds the app; the API then serves the website + admin on ONE port (4000)

Put it behind HTTPS with any one of:
- a **Cloudflare Tunnel** (no port-forwarding, free) pointing a domain at `http://localhost:4000`;
- **Caddy** or **nginx** on a server with a domain name (automatic or Let's Encrypt certificates);
- a cloud host (a small VPS + managed PostgreSQL).

Keep the process running (Windows: Task Scheduler / NSSM service; Linux: systemd or pm2) and make sure PostgreSQL starts with the machine.

## 6. Check after it is live
- Open the domain on a phone: the website loads, "Add to home screen" works for staff at `/#/dashboard`.
- Sign in as each role and confirm what each can see.
- Place a website order from a customer's phone: it should appear in **WhatsApp orders** within ~15 seconds with a bell notification.
- Print a receipt and a refund slip.

## Known limits (not blockers)
- Website addresses use `#` so Google sees very little of the site.
- No online card payment: orders are paid on delivery or at the shop.
- No staff management page yet (use `db:add-user`).
- The WhatsApp Business API is not connected: staff message customers with the built-in `wa.me` buttons.
