// Go-live reset: removes ALL demo/test business data so the shop starts clean.
// Keeps: user accounts, shop settings (logo, name, address...), low-stock level, schema.
// Removes: products + variants, stock, sales + refunds, repairs, WhatsApp/website orders, IMEI units, notifications, customers, audit logs.
// Sale / order / ticket numbers restart at 1.
//
//   npm run db:reset-demo            -> dry run: only shows what WOULD be deleted
//   npm run db:reset-demo -- --yes   -> really deletes (cannot be undone: take a backup first, see GO-LIVE.md)
import 'dotenv/config';
import { pool } from '../db.js';

const TABLES = ['notification_reads', 'notifications', 'whatsapp_order_items', 'whatsapp_orders', 'sale_return_items', 'sale_returns', 'payments', 'sale_items', 'sales',
  'repair_parts', 'repair_status_history', 'repair_tickets', 'stock_movements', 'inventory_units', 'product_variants', 'products', 'categories', 'customers', 'audit_logs'];
const confirmed = process.argv.includes('--yes');

try {
  console.log(confirmed ? 'DELETING demo data...\n' : 'DRY RUN - nothing is deleted. Add --yes to delete.\n');
  for (const table of TABLES) {
    const { rows } = await pool.query(`SELECT count(*)::int AS n FROM ${table}`);
    console.log(`${String(rows[0].n).padStart(6)}  ${table}`);
  }
  const { rows: users } = await pool.query('SELECT email, role FROM users ORDER BY created_at');
  console.log(`\nKept: ${users.length} user(s) (${users.map(user => `${user.email} [${user.role}]`).join(', ')}), shop settings, schema.`);
  if (!confirmed) { console.log('\nRun again with --yes to delete.'); }
  else {
    await pool.query(`TRUNCATE ${TABLES.join(', ')} RESTART IDENTITY CASCADE`);
    console.log('\nDone. The shop is empty and numbering starts at 1. Add your real products from Products -> Add product.');
  }
} finally { await pool.end(); }
