import { pool } from './db.js';

const ALL = ['admin', 'manager', 'cashier', 'technician'];
// Who can see each kind of notification.
export const AUDIENCE = {
  low_stock: ['admin', 'manager', 'cashier'],
  out_of_stock: ['admin', 'manager', 'cashier'],
  refund: ['admin', 'manager'],
  sale: ['admin', 'manager'],            // cashiers also see the sales they rang up themselves (see listFor)
  repair_new: ['admin', 'manager', 'technician'],
  repair_status: ['admin', 'manager', 'technician'],
  repair_ready: ['admin', 'manager', 'technician', 'cashier'],
  repair_due: ['admin', 'manager', 'technician'],
  repair_overdue: ['admin', 'manager', 'technician'],
  whatsapp: ['admin', 'manager', 'cashier'],
};

export async function lowStockThreshold(db = pool) {
  const { rows } = await db.query(`SELECT value FROM settings WHERE key='low_stock_threshold'`);
  const value = Number(rows[0]?.value);
  return Number.isFinite(value) && value >= 0 ? value : 3;
}

/** Adds a notification. A dedupe key makes repeated calls for the same event a no-op. */
export async function notify({ type, severity = 'info', title, body = '', page = null, actorId = null, dedupeKey = null }, db = pool) {
  const roles = AUDIENCE[type] || ALL;
  await db.query(
    `INSERT INTO notifications(type,severity,title,body,link_page,roles,actor_id,dedupe_key) VALUES($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT (dedupe_key) DO NOTHING`,
    [type, severity, title.slice(0, 200), body.slice(0, 400), page, roles, actorId, dedupeKey]);
}

const today = () => new Date().toISOString().slice(0, 10);

/** Notifications for stock crossing the low-stock line (or reaching zero) after a sale. */
export async function stockAlert({ variantId, name, label, before, after }, threshold, db = pool) {
  const what = `${name}${label ? ` · ${label}` : ''}`;
  if (after <= 0 && before > 0) {
    await notify({ type: 'out_of_stock', severity: 'danger', title: `${what} is out of stock`, body: 'Sold out. Restock to keep selling it.', page: 'products', dedupeKey: `stock:${variantId}:out:${today()}` }, db);
  } else if (after > 0 && after <= threshold && before > threshold) {
    await notify({ type: 'low_stock', severity: 'warning', title: `Low stock: ${what}`, body: `Only ${after} left (alert level is ${threshold}).`, page: 'products', dedupeKey: `stock:${variantId}:low:${after}:${today()}` }, db);
  }
}

/** Periodic sweep for things nobody "did": low stock found on load, and repairs due or overdue. */
export async function runScans() {
  const threshold = await lowStockThreshold();
  const { rows: variants } = await pool.query(
    `SELECT v.id,p.name,v.label,COALESCE((SELECT SUM(quantity) FROM stock_movements WHERE variant_id=v.id),0)::int AS stock
     FROM product_variants v JOIN products p ON p.id=v.product_id WHERE v.is_active AND p.is_active`);
  for (const variant of variants) {
    if (variant.stock <= 0) await stockAlert({ variantId: variant.id, name: variant.name, label: variant.label, before: 1, after: variant.stock }, threshold);
    else if (variant.stock <= threshold) await stockAlert({ variantId: variant.id, name: variant.name, label: variant.label, before: threshold + 1, after: variant.stock }, threshold);
  }
  const { rows: tickets } = await pool.query(
    `SELECT ticket_number,customer_name,device_model,promised_at::text AS promised,(promised_at < CURRENT_DATE) AS late
     FROM repair_tickets WHERE promised_at IS NOT NULL AND promised_at <= CURRENT_DATE AND status NOT IN ('completed','collected','cancelled','ready_for_pickup')`);
  for (const ticket of tickets) {
    const base = `#REP-${ticket.ticket_number} · ${ticket.device_model}`;
    if (ticket.late) await notify({ type: 'repair_overdue', severity: 'danger', title: `Repair overdue: ${base}`, body: `${ticket.customer_name} was promised it on ${ticket.promised}.`, page: 'repairs', dedupeKey: `repair-overdue:${ticket.ticket_number}:${today()}` });
    else await notify({ type: 'repair_due', severity: 'warning', title: `Repair due today: ${base}`, body: `Promised to ${ticket.customer_name} for today.`, page: 'repairs', dedupeKey: `repair-due:${ticket.ticket_number}:${today()}` });
  }
  await pool.query(`DELETE FROM notifications WHERE created_at < now() - interval '60 days'`);
}
