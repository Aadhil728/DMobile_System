import { Router } from 'express';
import { z } from 'zod';
import { pool, withTransaction } from '../db.js';
import { requireRole } from '../middleware/auth.js';
import { notify } from '../notifications.js';
import { assertAvailable, bad, loadVariants, priceItems } from '../orders.js';

const router = Router();
router.use(requireRole('admin', 'manager', 'cashier'));

const itemSchema = z.object({ variantId: z.string().uuid(), qty: z.number().int().positive().max(100) });
const orderSchema = z.object({
  customer: z.string().trim().min(2, 'Enter the customer name').max(120),
  phone: z.string().trim().min(7, 'Enter the customer WhatsApp number').max(40),
  fulfilment: z.enum(['pickup', 'delivery']).default('pickup'),
  address: z.string().trim().max(300).default(''),
  deliveryFee: z.number().nonnegative().max(1_000_000).default(0),
  notes: z.string().trim().max(500).default(''),
  items: z.array(itemSchema).min(1, 'Add at least one item').max(50),
  reserve: z.boolean().default(true),     // create as "confirmed" (stock held) instead of "new"
});

const merge = items => [...items.reduce((map, item) => map.set(item.variantId, (map.get(item.variantId) || 0) + item.qty), new Map())].map(([variantId, qty]) => ({ variantId, qty }));
const money = value => `LKR ${Number(value).toLocaleString('en-US', { minimumFractionDigits: 2 })}`;

export const ORDER_SELECT = `SELECT o.id,o.order_number,o.source,o.status,o.customer_name,o.customer_phone,o.fulfilment,o.address,o.delivery_fee::float8 AS delivery_fee,o.notes,o.cancel_reason,
  o.subtotal::float8 AS subtotal,o.total::float8 AS total,o.created_at,o.confirmed_at,o.completed_at,
  (SELECT s.sale_number FROM sales s WHERE s.id=o.sale_id) AS sale_number,
  (SELECT u.name FROM users u WHERE u.id=o.created_by) AS created_by,
  COALESCE((SELECT json_agg(json_build_object('id',i.id,'productId',i.product_id,'variantId',i.variant_id,'name',p.name,'label',v.label,
      'imageUrl',COALESCE(v.image_path,p.image_path,''),'tracked',p.imei_tracked,'qty',i.quantity,'price',i.unit_price::float8) ORDER BY i.id)
    FROM whatsapp_order_items i JOIN products p ON p.id=i.product_id JOIN product_variants v ON v.id=i.variant_id WHERE i.order_id=o.id),'[]'::json) AS items
  FROM whatsapp_orders o`;

export const presentOrder = row => ({
  id: row.id, number: Number(row.order_number), source: row.source, status: row.status, customer: row.customer_name, phone: row.customer_phone,
  fulfilment: row.fulfilment, address: row.address, deliveryFee: row.delivery_fee, notes: row.notes, cancelReason: row.cancel_reason || '',
  subtotal: row.subtotal, total: row.total, createdAt: row.created_at, confirmedAt: row.confirmed_at, completedAt: row.completed_at,
  saleNumber: row.sale_number ? Number(row.sale_number) : null, createdBy: row.created_by || (row.source === 'link' ? 'Order link' : ''), items: row.items,
});

const findOne = async (db, id) => { const { rows } = await db.query(`${ORDER_SELECT} WHERE o.id=$1`, [id]); return rows[0] ? presentOrder(rows[0]) : null; };

// Everything still open, plus the last 60 days of history.
router.get('/', async (_req, res, next) => {
  try {
    const { rows } = await pool.query(`${ORDER_SELECT} WHERE o.status IN ('new','confirmed','ready') OR o.created_at >= now() - interval '60 days' ORDER BY o.created_at DESC LIMIT 500`);
    res.json({ data: rows.map(presentOrder) });
  } catch (error) { next(error); }
});

async function writeItems(client, orderId, lines) {
  await client.query('DELETE FROM whatsapp_order_items WHERE order_id=$1', [orderId]);
  for (const line of lines) await client.query(`INSERT INTO whatsapp_order_items(order_id,product_id,variant_id,quantity,unit_price) VALUES($1,$2,$3,$4,$5)`, [orderId, line.variant.product_id, line.variantId, line.qty, line.price]);
}

router.post('/', async (req, res, next) => {
  try {
    const input = orderSchema.parse(req.body);
    if (input.fulfilment === 'delivery' && !input.address) throw bad('Enter the delivery address');
    const items = merge(input.items);
    const id = await withTransaction(async client => {
      const byId = await loadVariants(client, items);
      const { lines, subtotal } = priceItems(items, byId);
      if (input.reserve) assertAvailable(items, byId);
      const fee = input.fulfilment === 'delivery' ? input.deliveryFee : 0;
      const { rows: [order] } = await client.query(
        `INSERT INTO whatsapp_orders(source,status,customer_name,customer_phone,fulfilment,address,delivery_fee,notes,subtotal,total,created_by,confirmed_at)
         VALUES('manual',$1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING id`,
        [input.reserve ? 'confirmed' : 'new', input.customer, input.phone, input.fulfilment, input.fulfilment === 'delivery' ? input.address : '', fee, input.notes, subtotal, Math.round((subtotal + fee) * 100) / 100, req.user.sub, input.reserve ? new Date() : null]);
      await writeItems(client, order.id, lines);
      return order.id;
    });
    const order = await findOne(pool, id);
    try { await notify({ type: 'whatsapp', severity: 'info', title: `WhatsApp order #WA-${order.number} · ${order.customer}`, body: `${order.items.length} ${order.items.length === 1 ? 'item' : 'items'} · ${money(order.total)} · ${req.user.name}`, page: 'orders', actorId: req.user.sub }); } catch (e) { console.error('Notification failed:', e.message); }
    res.status(201).json({ data: order });
  } catch (error) { next(error); }
});

// Edit an open order (customer, delivery details, items). Stock is re-checked when the order holds a reservation.
router.put('/:id', async (req, res, next) => {
  try {
    const input = orderSchema.parse(req.body);
    if (input.fulfilment === 'delivery' && !input.address) throw bad('Enter the delivery address');
    const items = merge(input.items);
    await withTransaction(async client => {
      const { rows: [current] } = await client.query(`SELECT id,status FROM whatsapp_orders WHERE id=$1 FOR UPDATE`, [req.params.id]);
      if (!current) throw bad('Order not found', 404);
      if (!['new', 'confirmed', 'ready'].includes(current.status)) throw bad('Only open orders can be edited', 409);
      const byId = await loadVariants(client, items, current.id);
      const { lines, subtotal } = priceItems(items, byId);
      if (current.status !== 'new') assertAvailable(items, byId);
      const fee = input.fulfilment === 'delivery' ? input.deliveryFee : 0;
      await client.query(
        `UPDATE whatsapp_orders SET customer_name=$2,customer_phone=$3,fulfilment=$4,address=$5,delivery_fee=$6,notes=$7,subtotal=$8,total=$9,updated_at=now() WHERE id=$1`,
        [current.id, input.customer, input.phone, input.fulfilment, input.fulfilment === 'delivery' ? input.address : '', fee, input.notes, subtotal, Math.round((subtotal + fee) * 100) / 100]);
      await writeItems(client, current.id, lines);
    });
    res.json({ data: await findOne(pool, req.params.id) });
  } catch (error) { next(error); }
});

const FLOW = { new: ['confirmed', 'cancelled'], confirmed: ['ready', 'cancelled', 'new'], ready: ['confirmed', 'cancelled'], cancelled: ['new'] };
const statusSchema = z.object({ status: z.enum(['new', 'confirmed', 'ready', 'cancelled']), reason: z.string().trim().max(300).optional() });

// Completed is only ever set by taking payment at the POS (see POST /api/sales with orderId).
router.patch('/:id/status', async (req, res, next) => {
  try {
    const { status, reason } = statusSchema.parse(req.body);
    const label = await withTransaction(async client => {
      const { rows: [current] } = await client.query(`SELECT id,status,order_number,customer_name FROM whatsapp_orders WHERE id=$1 FOR UPDATE`, [req.params.id]);
      if (!current) throw bad('Order not found', 404);
      if (current.status === status) return null;
      if (!(FLOW[current.status] || []).includes(status)) throw bad(`A ${current.status} order cannot be moved to ${status}`, 409);
      if (status === 'confirmed' && current.status === 'new') {
        const { rows: items } = await client.query(`SELECT variant_id AS "variantId",quantity AS qty FROM whatsapp_order_items WHERE order_id=$1`, [current.id]);
        assertAvailable(items, await loadVariants(client, items, current.id));
      }
      await client.query(
        `UPDATE whatsapp_orders SET status=$2::varchar,cancel_reason=$3,confirmed_at=CASE WHEN $2::varchar='confirmed' AND confirmed_at IS NULL THEN now() ELSE confirmed_at END,updated_at=now() WHERE id=$1`,
        [current.id, status, status === 'cancelled' ? (reason || null) : null]);
      return `#WA-${current.order_number} · ${current.customer_name}`;
    });
    if (label && status === 'cancelled') {
      try { await notify({ type: 'whatsapp', severity: 'warning', title: `WhatsApp order cancelled: ${label}`, body: reason || 'No reason given.', page: 'orders', actorId: req.user.sub }); } catch (e) { console.error('Notification failed:', e.message); }
    }
    res.json({ data: await findOne(pool, req.params.id) });
  } catch (error) { next(error); }
});

export default router;
