import { Router } from 'express';
import { z } from 'zod';
import { pool, withTransaction, ensureSchema } from '../db.js';
import { notify } from '../notifications.js';
import { assertAvailable, bad, loadVariants, priceItems, reservedSql } from '../orders.js';
import { SHOP_DEFAULTS } from './settings.js';

// Unauthenticated: this is what the shop's public order link talks to. Keep it small and defensive.
const router = Router();

const hits = new Map();   // "bucket:ip" -> timestamps of recent requests
function limited(ip, bucket = 'order', max = 5) {
  const key = `${bucket}:${ip}`;
  const now = Date.now();
  const recent = (hits.get(key) || []).filter(time => now - time < 10 * 60 * 1000);
  hits.set(key, recent);
  if (recent.length >= max) return true;
  recent.push(now);
  return false;
}
// Lookup limiter that only counts FAILED tries: check first (no count), record after a wrong number/phone.
function recentHits(key) {
  const now = Date.now();
  const recent = (hits.get(key) || []).filter(time => now - time < 10 * 60 * 1000);
  hits.set(key, recent);
  return recent;
}
const isLocked = (ip, bucket, max) => recentHits(`${bucket}:${ip}`).length >= max;
const recordFailure = (ip, bucket) => { recentHits(`${bucket}:${ip}`).push(Date.now()); };
setInterval(() => { const cutoff = Date.now() - 10 * 60 * 1000; for (const [key, list] of hits) if (!list.some(time => time > cutoff)) hits.delete(key); }, 10 * 60 * 1000).unref();

router.get('/catalogue', async (_req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT p.id,p.name,p.brand,p.category,p.description,p.image_path,p.option_names,p.created_at,
         COALESCE((SELECT json_agg(json_build_object('id',v.id,'label',v.label,'options',v.options,'price',v.selling_price::float8,'imageUrl',COALESCE(v.image_path,''),
             'available',GREATEST(0,COALESCE((SELECT SUM(quantity) FROM stock_movements WHERE variant_id=v.id),0)::int - ${reservedSql('v.id', 'NULL')})) ORDER BY v.position,v.created_at)
           FROM product_variants v WHERE v.product_id=p.id AND v.is_active),'[]'::json) AS variants
       FROM products p WHERE p.is_active AND p.publish ORDER BY p.created_at DESC`);
    const { rows: [shop] } = await pool.query(`SELECT value FROM settings WHERE key='shop'`).then(r => ({ rows: r.rows.length ? r.rows : [{ value: {} }] }));
    const products = rows.map(row => ({
      id: row.id, name: row.name, brand: row.brand || '', category: row.category || 'Other', detail: row.description || '', imageUrl: row.image_path || '',
      optionNames: row.option_names || [], createdAt: row.created_at,
      variants: row.variants.map(variant => ({ id: variant.id, label: variant.label, options: variant.options || {}, price: variant.price, imageUrl: variant.imageUrl, max: Math.min(variant.available, 10), soldOut: variant.available <= 0 })),
    })).filter(product => product.variants.length);
    res.set('Cache-Control', 'no-store');
    res.json({ data: { shop: { name: shop.value.name || 'DMobile', tagline: shop.value.tagline || '', logo: shop.value.logo || '/logo.jpeg', whatsapp: shop.value.whatsapp || '+94 78 284 6006', phone: shop.value.phone || '', address: shop.value.address || 'DMobile shop location', mapsUrl: shop.value.mapsUrl || 'https://maps.app.goo.gl/VvGib5egPQe6vf81A' }, products } });
  } catch (error) { next(error); }
});

// ---- Customer receipt link: /receipt/<token> (no login, the random token is the proof) ----
router.get('/receipts/:token', async (req, res, next) => {
  try {
    const token = String(req.params.token || '').toLowerCase();
    if (!/^[0-9a-f]{32}$/.test(token)) throw bad('Receipt not found', 404);
    await ensureSchema();   // hosted databases may predate migration 011 (sales.public_token)
    const { rows: [sale] } = await pool.query(
      `SELECT s.sale_number, s.completed_at, s.subtotal::float8 AS subtotal, s.discount_amount::float8 AS discount, s.tax_amount::float8 AS tax, s.total::float8 AS total,
         COALESCE((SELECT SUM(p.amount) FROM payments p WHERE p.sale_id=s.id AND p.method='cash'),0)::float8 AS cash,
         COALESCE((SELECT SUM(p.amount) FROM payments p WHERE p.sale_id=s.id AND p.method<>'cash'),0)::float8 AS card,
         (SELECT c.phone FROM customers c WHERE c.id=s.customer_id) AS customer,
         (SELECT c.name FROM customers c WHERE c.id=s.customer_id) AS customer_name,
         (SELECT u.name FROM users u WHERE u.id=s.created_by) AS cashier,
         COALESCE((SELECT SUM(r.amount) FROM sale_returns r WHERE r.sale_id=s.id),0)::float8 AS refunded,
         COALESCE((SELECT json_agg(json_build_object('number',r.return_number,'time',r.created_at,'amount',r.amount::float8,'method',INITCAP(r.method::text)) ORDER BY r.created_at) FROM sale_returns r WHERE r.sale_id=s.id),'[]'::json) AS refunds,
         COALESCE((SELECT json_agg(json_build_object('itemId',si.id,'returned',COALESCE((SELECT SUM(ri.quantity) FROM sale_return_items ri WHERE ri.sale_item_id=si.id),0)::int,'id',si.product_id,'variantId',si.variant_id,'name',pr.name,'label',v.label,'imei',si.imei,'qty',si.quantity,'price',si.unit_price::float8) ORDER BY si.id) FROM sale_items si JOIN products pr ON pr.id=si.product_id JOIN product_variants v ON v.id=si.variant_id WHERE si.sale_id=s.id),'[]'::json) AS items
       FROM sales s WHERE s.public_token=$1 AND s.status='completed'`, [token]);
    if (!sale) throw bad('Receipt not found', 404);
    const { rows: [shopRow] } = await pool.query(`SELECT value FROM settings WHERE key='shop'`);
    const saved = shopRow?.value || {};
    const shop = {
      name: saved.name || SHOP_DEFAULTS.name, tagline: saved.tagline || SHOP_DEFAULTS.tagline, logo: saved.logo || SHOP_DEFAULTS.logo,
      address: saved.address || SHOP_DEFAULTS.address, phone: saved.phone || '', whatsapp: saved.whatsapp || SHOP_DEFAULTS.whatsapp,
      mapsUrl: saved.mapsUrl || SHOP_DEFAULTS.mapsUrl, footer: saved.footer || SHOP_DEFAULTS.footer, note: saved.note || SHOP_DEFAULTS.note,
    };
    res.set('Cache-Control', 'no-store');
    res.json({ data: { shop, sale: {
      id: Number(sale.sale_number), time: sale.completed_at, subtotal: sale.subtotal, discount: sale.discount, tax: sale.tax, total: sale.total,
      cash: sale.cash, card: sale.card, customer: sale.customer || '', customerName: sale.customer_name || '', cashier: sale.cashier || '', refunded: sale.refunded, refunds: sale.refunds, items: sale.items,
    } } });
  } catch (error) { next(error); }
});

const publicOrder = z.object({
  customer: z.string().trim().min(2, 'Enter your name').max(80),
  phone: z.string().trim().min(7, 'Enter your WhatsApp number').max(20).regex(/^[0-9+\s()-]+$/, 'Enter a valid phone number'),
  fulfilment: z.enum(['pickup', 'delivery']),
  address: z.string().trim().max(300).default(''),
  notes: z.string().trim().max(300).default(''),
  items: z.array(z.object({ variantId: z.string().uuid(), qty: z.number().int().positive().max(10) })).min(1, 'Your basket is empty').max(20),
  website: z.string().max(0).optional(),     // honeypot: real people never fill this in
});

router.post('/orders', async (req, res, next) => {
  try {
    if (limited(req.ip)) throw bad('Too many orders from this device. Please wait a few minutes or message us on WhatsApp.', 429);
    const input = publicOrder.parse(req.body);
    if (input.fulfilment === 'delivery' && input.address.length < 5) throw bad('Enter your delivery address');
    const items = [...input.items.reduce((map, item) => map.set(item.variantId, (map.get(item.variantId) || 0) + item.qty), new Map())].map(([variantId, qty]) => ({ variantId, qty }));
    const created = await withTransaction(async client => {
      const byId = await loadVariants(client, items, null, { lock: false });
      for (const variant of byId.values()) if (!variant.publish) throw bad('Something in your basket is no longer available', 409);
      const { lines, subtotal } = priceItems(items, byId);
      assertAvailable(items, byId);                    // checked, but stock is only held once staff confirm the order
      const { rows: [order] } = await client.query(
        `INSERT INTO whatsapp_orders(source,status,customer_name,customer_phone,fulfilment,address,notes,subtotal,total) VALUES('link','new',$1,$2,$3,$4,$5,$6,$6) RETURNING id,order_number`,
        [input.customer, input.phone, input.fulfilment, input.fulfilment === 'delivery' ? input.address : '', input.notes, subtotal]);
      for (const line of lines) await client.query(`INSERT INTO whatsapp_order_items(order_id,product_id,variant_id,quantity,unit_price) VALUES($1,$2,$3,$4,$5)`, [order.id, line.variant.product_id, line.variantId, line.qty, line.price]);
      return { number: Number(order.order_number), total: subtotal, lines: lines.map(line => ({ name: line.variant.name, label: line.variant.label, qty: line.qty, price: line.price })) };
    });
    try { await notify({ type: 'whatsapp', severity: 'info', title: `New WhatsApp order #WA-${created.number} · ${input.customer}`, body: `${created.lines.length} ${created.lines.length === 1 ? 'item' : 'items'} · LKR ${created.total.toLocaleString('en-US', { minimumFractionDigits: 2 })} · from the order link`, page: 'orders' }); } catch (e) { console.error('Notification failed:', e.message); }
    res.status(201).json({ data: created });
  } catch (error) { next(error); }
});

// ---- Order tracking: order number + the phone it was placed with ----
const STATUS_TEXT = {
  new: ['Received', 'We have your order and will confirm it on WhatsApp shortly.'],
  confirmed: ['Confirmed', 'Your order is confirmed and your items are set aside.'],
  ready_pickup: ['Ready for pickup', 'Your order is ready. Come and collect it from the shop.'],
  ready_delivery: ['Out for delivery', 'Your order is on its way.'],
  completed: ['Completed', 'Thank you for shopping with us.'],
  cancelled: ['Cancelled', 'This order was cancelled. Message us on WhatsApp if you have questions.'],
};
const TRACK_MAX_FAILS = 30;   // wrong number/phone tries per IP per 10 minutes
const lastDigits = value => String(value || '').replace(/\D/g, '').slice(-9);

router.get('/orders/track', async (req, res, next) => {
  try {
    // Only wrong number/phone answers count toward the limit; a locked IP is refused before any DB work.
    if (isLocked(req.ip, 'track', TRACK_MAX_FAILS)) throw bad('Too many tries. Please wait a few minutes and try again.', 429);
    // Strip formatting first ('WA-8', '#WA-8', '+94 77 123 4567'), then validate the digits.
    const asText = value => (typeof value === 'string' ? value : '');
    const number = asText(req.query.number).replace(/\D/g, '');
    const phone = asText(req.query.phone).replace(/\D/g, '');
    if (!/^\d{1,9}$/.test(number)) throw bad('Enter your order number, like WA-8.');
    if (phone.length < 9 || phone.length > 15) throw bad('Enter the phone number you ordered with (at least 9 digits).');
    const { rows: [order] } = await pool.query(
      `SELECT id,order_number,status,customer_name,customer_phone,fulfilment,address,subtotal::float8,created_at,updated_at FROM whatsapp_orders WHERE order_number=$1`, [Number(number)]);
    // same answer for "no such order" and "wrong phone" so order numbers cannot be probed
    const stored = lastDigits(order?.customer_phone);   // empty/NULL phone on the row never matches (>= 9 digits needed)
    if (!order || stored.length < 9 || stored !== lastDigits(phone)) { recordFailure(req.ip, 'track'); throw bad('We could not find an order with that number and phone.', 404); }
    const { rows: items } = await pool.query(
      `SELECT p.name,v.label,i.quantity,i.unit_price::float8 AS price FROM whatsapp_order_items i JOIN products p ON p.id=i.product_id LEFT JOIN product_variants v ON v.id=i.variant_id WHERE i.order_id=$1`, [order.id]);
    const key = order.status === 'ready' ? `ready_${order.fulfilment}` : order.status;
    const [label, text] = STATUS_TEXT[key];
    res.set('Cache-Control', 'no-store');
    res.json({ data: { number: Number(order.order_number), status: order.status, statusLabel: label, statusText: text, fulfilment: order.fulfilment, address: order.fulfilment === 'delivery' ? (order.address || '') : '', total: order.subtotal, placedAt: order.created_at, updatedAt: order.updated_at,
      customer: String(order.customer_name || '').split(' ')[0], items: items.map(item => ({ name: item.name, label: item.label || '', qty: item.quantity, price: item.price })) } });
  } catch (error) { next(error); }
});

// Public repair tracking uses the same ticket number + phone proof as order tracking.
const REPAIR_STATUS = {
  received: ['Received', 'We have your device and it is waiting for inspection.'],
  diagnosing: ['Diagnosing', 'A technician is checking your device.'],
  awaiting_parts: ['Awaiting parts', 'We are waiting for the parts needed for your repair.'],
  in_repair: ['In repair', 'Your device is currently being repaired.'],
  ready_for_pickup: ['Ready for pickup', 'Your device is ready to collect from the shop.'],
  completed: ['Completed', 'The repair work has been completed.'],
  collected: ['Collected', 'This repair ticket has been completed and collected.'],
  cancelled: ['Cancelled', 'This repair ticket was cancelled. Please contact the shop if you have questions.'],
};

router.get('/repairs/track', async (req, res, next) => {
  try {
    if (isLocked(req.ip, 'repair-track', TRACK_MAX_FAILS)) throw bad('Too many tries. Please wait a few minutes and try again.', 429);
    const asText = value => (typeof value === 'string' ? value : '');
    const number = asText(req.query.number).replace(/\D/g, '');
    const phone = asText(req.query.phone).replace(/\D/g, '');
    if (!/^\d{1,9}$/.test(number)) throw bad('Enter your repair ticket number, like REP-11.');
    if (phone.length < 9 || phone.length > 15) throw bad('Enter the phone number used for this repair (at least 9 digits).');
    const { rows: [repair] } = await pool.query(
      `SELECT ticket_number,status,customer_name,customer_phone,device_model,imei_or_serial,reported_issue,
              estimated_fee::float8 AS fee,promised_at,created_at,updated_at
       FROM repair_tickets WHERE ticket_number=$1`, [Number(number)]);
    const stored = lastDigits(repair?.customer_phone);
    if (!repair || stored.length < 9 || stored !== lastDigits(phone)) {
      recordFailure(req.ip, 'repair-track');
      throw bad('We could not find a repair with that ticket number and phone.', 404);
    }
    const [label, text] = REPAIR_STATUS[repair.status] || [repair.status, 'Contact the shop for the latest repair update.'];
    res.set('Cache-Control', 'no-store');
    res.json({ data: {
      type: 'repair', number: Number(repair.ticket_number), status: repair.status, statusLabel: label, statusText: text,
      customer: String(repair.customer_name || '').split(' ')[0], device: repair.device_model, imei: repair.imei_or_serial,
      issue: repair.reported_issue, fee: repair.fee, due: repair.promised_at, receivedAt: repair.created_at, updatedAt: repair.updated_at,
    } });
  } catch (error) { next(error); }
});

// ---- Repair booking from the website: creates a normal Received ticket for the technicians ----
const repairBooking = z.object({
  customer: z.string().trim().min(2, 'Enter your name').max(80),
  phone: z.string().trim().min(7, 'Enter your phone number').max(20).regex(/^[0-9+\s()-]+$/, 'Enter a valid phone number'),
  device: z.string().trim().min(2, 'Which phone is it?').max(120),
  issue: z.string().trim().min(5, 'Tell us what is wrong').max(400),
  website: z.string().max(0).optional(),
});

router.post('/repairs', async (req, res, next) => {
  try {
    if (limited(req.ip, 'repair', 4)) throw bad('Too many requests from this device. Please call or message us on WhatsApp.', 429);
    const input = repairBooking.parse(req.body);
    const created = await withTransaction(async client => {
      const { rows } = await client.query(
        `INSERT INTO repair_tickets(customer_name,customer_phone,device_model,imei_or_serial,reported_issue,priority,technician_name,status,promised_at,estimated_fee)
         VALUES($1,$2,$3,'Not given',$4,'normal','Unassigned','received',(now() + interval '3 days')::date,0) RETURNING id,ticket_number`,
        [input.customer, input.phone, input.device, `Booked online: ${input.issue}`]);
      await client.query(`INSERT INTO repair_status_history(repair_ticket_id,to_status,note) VALUES($1,'received','Booked from the website')`, [rows[0].id]);
      return Number(rows[0].ticket_number);
    });
    notify({ type: 'repair_new', severity: 'info', title: `Online repair booking #REP-${created} · ${input.device}`, body: `${input.customer} · ${input.phone} · ${input.issue}`, page: 'repairs' }).catch(() => {});
    res.status(201).json({ data: { ticket: created } });
  } catch (error) { next(error); }
});

export default router;
