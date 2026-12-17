import { notify, stockAlert, lowStockThreshold } from '../notifications.js';
import { Router } from 'express';
import { z } from 'zod';
import { pool, withTransaction, ensureSchema } from '../db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { TAX_RATE } from '../lib.js';
import { reservedSql } from '../orders.js';

const router = Router();
router.use(requireAuth);
router.use(async (_req, _res, next) => { try { await ensureSchema(); next(); } catch (error) { next(error); } });

const saleSchema = z.object({
  items: z.array(z.object({ id: z.string().uuid(), qty: z.number().int().positive().max(1000), imei: z.string().trim().max(30).optional() })).min(1).max(100),
  customerPhone: z.string().trim().max(40).optional().default(''),
  customerName: z.string().trim().max(120).optional().default(''),
  discount: z.number().nonnegative().optional().default(0),
  method: z.enum(['Card', 'Cash', 'Split']),
  cash: z.number().nonnegative().optional().default(0),
  orderId: z.string().uuid().optional(),      // completing a WhatsApp order: its own reservation does not count against it
});

const round = value => Math.round(value * 100) / 100;

router.get('/', async (req, res, next) => {
  try {
    // Either ?days=N (last N days) or ?from=YYYY-MM-DD&to=YYYY-MM-DD (inclusive, server-local days).
    const isDate = value => /^\d{4}-\d{2}-\d{2}$/.test(String(value || ''));
    let range, values;
    if (isDate(req.query.from) && isDate(req.query.to)) { range = `s.completed_at >= $1::date AND s.completed_at < ($2::date + 1)`; values = [req.query.from, req.query.to]; }
    else { range = `s.completed_at >= now() - make_interval(days => $1::int)`; values = [Math.min(366, Math.max(1, Number(req.query.days) || 30))]; }
    const { rows } = await pool.query(
      `SELECT s.sale_number AS id, s.completed_at AS time, s.subtotal::float8 AS subtotal, s.discount_amount::float8 AS discount, s.tax_amount::float8 AS tax, s.total::float8 AS total, s.public_token,
        COALESCE((SELECT SUM(p.amount) FROM payments p WHERE p.sale_id=s.id AND p.method='cash'),0)::float8 AS cash,
        COALESCE((SELECT SUM(p.amount) FROM payments p WHERE p.sale_id=s.id AND p.method<>'cash'),0)::float8 AS card,
        COALESCE((SELECT CASE WHEN COUNT(DISTINCT p.method)>1 THEN 'Split' WHEN MIN(p.method::text)='cash' THEN 'Cash' ELSE 'Card' END FROM payments p WHERE p.sale_id=s.id),'Card') AS method,
        (SELECT c.phone FROM customers c WHERE c.id=s.customer_id) AS customer,
        (SELECT c.name FROM customers c WHERE c.id=s.customer_id) AS customer_name,
        (SELECT u.name FROM users u WHERE u.id=s.created_by) AS cashier,
        COALESCE((SELECT SUM(r.amount) FROM sale_returns r WHERE r.sale_id=s.id),0)::float8 AS refunded,
        COALESCE((SELECT json_agg(json_build_object('number',r.return_number,'time',r.created_at,'amount',r.amount::float8,'method',INITCAP(r.method::text),'reason',r.reason,'restock',r.restock,
          'cashier',(SELECT u.name FROM users u WHERE u.id=r.created_by),
          'items',(SELECT json_agg(json_build_object('itemId',ri.sale_item_id,'qty',ri.quantity,'amount',ri.amount::float8)) FROM sale_return_items ri WHERE ri.return_id=r.id)) ORDER BY r.created_at) FROM sale_returns r WHERE r.sale_id=s.id),'[]'::json) AS refunds,
        COALESCE((SELECT json_agg(json_build_object('itemId',si.id,'returned',COALESCE((SELECT SUM(ri.quantity) FROM sale_return_items ri WHERE ri.sale_item_id=si.id),0)::int,'id',si.product_id,'variantId',si.variant_id,'name',pr.name,'label',v.label,'code',v.barcode,'imei',si.imei,'qty',si.quantity,'price',si.unit_price::float8) ORDER BY si.id) FROM sale_items si JOIN products pr ON pr.id=si.product_id JOIN product_variants v ON v.id=si.variant_id WHERE si.sale_id=s.id),'[]'::json) AS items
       FROM sales s WHERE s.status='completed' AND ${range} ORDER BY s.completed_at`, values);
    res.json({ data: rows.map(({ public_token, customer_name, ...row }) => ({ ...row, id: Number(row.id), publicToken: public_token, customerName: customer_name || '' })) });
  } catch (error) { next(error); }
});

router.post('/', async (req, res, next) => {
  try {
    const input = saleSchema.parse(req.body);
    const sale = await withTransaction(async client => {
      let order = null;
      if (input.orderId) {
        ({ rows: [order] } = await client.query(`SELECT id,status,order_number FROM whatsapp_orders WHERE id=$1 FOR UPDATE`, [input.orderId]));
        if (!order) throw Object.assign(new Error('That WhatsApp order no longer exists'), { status: 404 });
        if (!['new', 'confirmed', 'ready'].includes(order.status)) throw Object.assign(new Error(`WhatsApp order #WA-${order.order_number} is already ${order.status}`), { status: 409 });
      }
      const ids = [...new Set(input.items.map(item => item.id))];
      // Lock the products so two cashiers cannot sell the last unit at the same time.
      const { rows: products } = await client.query(
        `SELECT v.id,v.product_id,p.name,v.label,p.imei_tracked,v.selling_price::float8 AS price,COALESCE((SELECT SUM(quantity) FROM stock_movements WHERE variant_id=v.id),0)::int AS stock,
           ${reservedSql('v.id', '$2')} AS reserved
         FROM product_variants v JOIN products p ON p.id=v.product_id WHERE v.id = ANY($1::uuid[]) AND v.is_active AND p.is_active ORDER BY v.id FOR UPDATE OF v`, [ids, order?.id ?? null]);
      const byId = new Map(products.map(product => [product.id, product]));
      const wanted = new Map();
      for (const item of input.items) wanted.set(item.id, (wanted.get(item.id) || 0) + item.qty);
      for (const [id, qty] of wanted) {
        const product = byId.get(id);
        if (!product) throw Object.assign(new Error('A product in this sale no longer exists'), { status: 409 });
        const free = Math.max(0, product.stock - product.reserved);
        if (free < qty) throw Object.assign(new Error(`Only ${free} of ${product.name}${product.label ? ` (${product.label})` : ''} in stock${product.reserved ? ` (${product.reserved} reserved for WhatsApp orders)` : ''}`), { status: 409 });
      }
      // IMEI-tracked phones are sold one physical unit at a time: every sale line names its IMEI.
      const unitsByVariant = new Map();
      for (const item of input.items) {
        const product = byId.get(item.id);
        const name = `${product.name}${product.label ? ` (${product.label})` : ''}`;
        if (product.imei_tracked) {
          if (!item.imei) throw Object.assign(new Error(`Choose which unit (IMEI) of ${name} is being sold`), { status: 400 });
          if (item.qty !== 1) throw Object.assign(new Error(`${name} is sold one IMEI at a time`), { status: 400 });
          const list = unitsByVariant.get(item.id) || [];
          const imei = item.imei.toUpperCase();
          if (list.includes(imei)) throw Object.assign(new Error(`IMEI ${imei} is on this sale twice`), { status: 400 });
          unitsByVariant.set(item.id, [...list, imei]);
        }
      }
      const allImeis = [...unitsByVariant.values()].flat();
      const unitRows = new Map();
      if (allImeis.length) {
        const { rows } = await client.query(`SELECT id,imei,variant_id FROM inventory_units WHERE imei = ANY($1::text[]) AND status='available' ORDER BY id FOR UPDATE`, [allImeis]);
        for (const row of rows) unitRows.set(row.imei, row);
        for (const [variantId, list] of unitsByVariant) for (const imei of list) {
          if (unitRows.get(imei)?.variant_id !== variantId) throw Object.assign(new Error(`IMEI ${imei} is not in stock (it may have just been sold)`), { status: 409 });
        }
      }
      const lines = [...wanted].map(([id, qty]) => ({ ...byId.get(id), qty, imeis: unitsByVariant.get(id) || [] }));
      const subtotal = round(lines.reduce((sum, line) => sum + line.price * line.qty, 0));
      const discount = round(Math.min(subtotal, input.discount));
      const tax = round((subtotal - discount) * TAX_RATE);
      const total = round(subtotal - discount + tax);
      let cash = 0;
      if (input.method === 'Cash') {
        if (input.cash < total) throw Object.assign(new Error('Cash received is less than the total'), { status: 400 });
        cash = total;
      } else if (input.method === 'Split') {
        cash = round(input.cash);
        if (cash <= 0 || cash >= total) throw Object.assign(new Error('Split cash amount must be between 0 and the total'), { status: 400 });
      }
      const card = round(total - cash);

      let customerId = null;
      let customerName = input.customerName.replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim();
      if (input.customerPhone) {
        const { rows: [customer] } = await client.query(
          `INSERT INTO customers(phone, name) VALUES($1, NULLIF($2, ''))
           ON CONFLICT(phone) DO UPDATE SET phone=EXCLUDED.phone, name=COALESCE(NULLIF(EXCLUDED.name, ''), customers.name)
           RETURNING id, COALESCE(name, '') AS name`, [input.customerPhone, customerName]);
        customerId = customer.id;
        customerName = customer.name;
      } else if (customerName) {
        const { rows: [customer] } = await client.query(`INSERT INTO customers(name) VALUES($1) RETURNING id`, [customerName]);
        customerId = customer.id;
      }
      const { rows: [created] } = await client.query(
        `INSERT INTO sales(customer_id,status,subtotal,discount_amount,tax_amount,total,created_by,completed_at) VALUES($1,'completed',$2,$3,$4,$5,$6,now()) RETURNING id,sale_number,completed_at,public_token`,
        [customerId, subtotal, discount, tax, total, req.user.sub]);
      for (const line of lines) {
        if (line.imei_tracked) {
          for (const imei of line.imeis) {
            const unit = unitRows.get(imei);
            const { rows: [item] } = await client.query(`INSERT INTO sale_items(sale_id,product_id,variant_id,quantity,unit_price,line_total,imei) VALUES($1,$2,$3,1,$4,$4,$5) RETURNING id`, [created.id, line.product_id, line.id, line.price, imei]);
            await client.query(`UPDATE inventory_units SET status='sold',sold_at=now(),sale_item_id=$2 WHERE id=$1`, [unit.id, item.id]);
            await client.query(`INSERT INTO stock_movements(product_id,variant_id,inventory_unit_id,quantity,movement_type,reference_type,reference_id,created_by) VALUES($1,$2,$3,-1,'sale','sale',$4,$5)`, [line.product_id, line.id, unit.id, created.id, req.user.sub]);
          }
          continue;
        }
        await client.query(`INSERT INTO sale_items(sale_id,product_id,variant_id,quantity,unit_price,line_total) VALUES($1,$2,$3,$4,$5,$6)`, [created.id, line.product_id, line.id, line.qty, line.price, round(line.price * line.qty)]);
        await client.query(`INSERT INTO stock_movements(product_id,variant_id,quantity,movement_type,reference_type,reference_id,created_by) VALUES($1,$2,$3,'sale','sale',$4,$5)`, [line.product_id, line.id, -line.qty, created.id, req.user.sub]);
      }
      if (cash > 0) await client.query(`INSERT INTO payments(sale_id,method,amount,created_by) VALUES($1,'cash',$2,$3)`, [created.id, cash, req.user.sub]);
      if (card > 0) await client.query(`INSERT INTO payments(sale_id,method,amount,created_by) VALUES($1,'card',$2,$3)`, [created.id, card, req.user.sub]);
      if (order) await client.query(`UPDATE whatsapp_orders SET status='completed',sale_id=$2,completed_at=now(),updated_at=now() WHERE id=$1`, [order.id, created.id]);
      return { id: Number(created.sale_number), time: created.completed_at, subtotal, discount, tax, total, method: input.method, cash, card, customer: input.customerPhone, customerName, publicToken: created.public_token, _lines: lines };
    });
    // Notifications must never fail a sale that has already been recorded.
    try {
      const { _lines: soldLines, ...publicSale } = sale;
      const threshold = await lowStockThreshold();
      const count = soldLines.reduce((sum, line) => sum + line.qty, 0);
      await notify({ type: 'sale', severity: 'success', title: `New sale #DM-${sale.id} · LKR ${sale.total.toLocaleString('en-US', { minimumFractionDigits: 2 })}`, body: `${count} ${count === 1 ? 'item' : 'items'} · ${sale.method} · ${req.user.name}`, page: 'sales', actorId: req.user.sub });
      for (const line of soldLines) await stockAlert({ variantId: line.id, name: line.name, label: line.label, before: line.stock, after: line.stock - line.qty }, threshold);
      return res.status(201).json({ data: publicSale });
    } catch (error) { console.error('Notification failed:', error.message); }
    delete sale._lines;
    res.status(201).json({ data: sale });
  } catch (error) { next(error); }
});

const refundSchema = z.object({
  items: z.array(z.object({ itemId: z.string().uuid(), qty: z.number().int().positive().max(1000) })).min(1).max(100),
  method: z.enum(['Cash', 'Card']),
  reason: z.string().trim().min(2, 'Enter a reason').max(300),
  restock: z.boolean().optional().default(true),
});

// Refund some or all of a completed sale. Admin / manager only.
router.post('/:number/refunds', requireRole('admin', 'manager'), async (req, res, next) => {
  try {
    const input = refundSchema.parse(req.body);
    const number = Number(req.params.number);
    if (!Number.isInteger(number)) return res.status(404).json({ error: 'Sale not found' });
    const result = await withTransaction(async client => {
      const { rows: [sale] } = await client.query(`SELECT id,sale_number,total::float8 AS total,subtotal::float8 AS subtotal FROM sales WHERE sale_number=$1 AND status='completed' FOR UPDATE`, [number]);
      if (!sale) throw Object.assign(new Error('Sale not found'), { status: 404 });
      const { rows: lines } = await client.query(
        `SELECT si.id,si.product_id,si.variant_id,si.imei,si.quantity,si.line_total::float8 AS line_total,COALESCE((SELECT SUM(ri.quantity) FROM sale_return_items ri WHERE ri.sale_item_id=si.id),0)::int AS returned
         FROM sale_items si WHERE si.sale_id=$1`, [sale.id]);
      const byId = new Map(lines.map(line => [line.id, line]));
      const wanted = new Map();
      for (const item of input.items) wanted.set(item.itemId, (wanted.get(item.itemId) || 0) + item.qty);
      for (const [itemId, qty] of wanted) {
        const line = byId.get(itemId);
        if (!line) throw Object.assign(new Error('An item does not belong to this sale'), { status: 400 });
        if (qty > line.quantity - line.returned) throw Object.assign(new Error(`Only ${line.quantity - line.returned} of an item can still be refunded`), { status: 409 });
      }
      const { rows: [{ refunded }] } = await client.query(`SELECT COALESCE(SUM(amount),0)::float8 AS refunded FROM sale_returns WHERE sale_id=$1`, [sale.id]);
      // The order-level discount is shared across the lines, so each unit refunds its share of what was actually paid.
      const ratio = sale.subtotal > 0 ? sale.total / sale.subtotal : 1;
      const parts = [...wanted].map(([itemId, qty]) => { const line = byId.get(itemId); return { line, qty, amount: round(line.line_total * ratio * qty / line.quantity) }; });
      const everythingBack = lines.every(line => line.quantity - line.returned - (wanted.get(line.id) || 0) === 0);
      let amount = round(parts.reduce((sum, part) => sum + part.amount, 0));
      if (everythingBack) { const remainder = round(sale.total - refunded); parts[parts.length - 1].amount = round(parts[parts.length - 1].amount + remainder - amount); amount = remainder; }
      if (amount < 0 || refunded + amount > sale.total + 0.005) throw Object.assign(new Error('This would refund more than the customer paid'), { status: 409 });
      const { rows: [ret] } = await client.query(
        `INSERT INTO sale_returns(sale_id,method,amount,reason,restock,created_by) VALUES($1,$2::payment_method,$3,$4,$5,$6) RETURNING id,return_number,created_at`,
        [sale.id, input.method.toLowerCase(), amount, input.reason, input.restock, req.user.sub]);
      for (const part of parts) {
        await client.query(`INSERT INTO sale_return_items(return_id,sale_item_id,quantity,amount) VALUES($1,$2,$3,$4)`, [ret.id, part.line.id, part.qty, part.amount]);
        if (part.line.imei) {
          // A returned phone goes back on the shelf (same IMEI, available again) - or is parked as 'returned' when it cannot be resold.
          const { rows: [unit] } = await client.query(`SELECT id FROM inventory_units WHERE sale_item_id=$1 FOR UPDATE`, [part.line.id]);
          if (unit && input.restock) {
            await client.query(`UPDATE inventory_units SET status='available',sold_at=NULL,sale_item_id=NULL WHERE id=$1`, [unit.id]);
            await client.query(`INSERT INTO stock_movements(product_id,variant_id,inventory_unit_id,quantity,movement_type,reference_type,reference_id,notes,created_by) VALUES($1,$2,$3,1,'return','refund',$4,$5,$6)`,
              [part.line.product_id, part.line.variant_id, unit.id, ret.id, input.reason.slice(0, 300), req.user.sub]);
          } else if (unit) await client.query(`UPDATE inventory_units SET status='returned' WHERE id=$1`, [unit.id]);
        } else if (input.restock) await client.query(`INSERT INTO stock_movements(product_id,variant_id,quantity,movement_type,reference_type,reference_id,notes,created_by) VALUES($1,$2,$3,'return','refund',$4,$5,$6)`,
          [part.line.product_id, part.line.variant_id, part.qty, ret.id, input.reason.slice(0, 300), req.user.sub]);
      }
      return { saleNumber: sale.sale_number, number: Number(ret.return_number), time: ret.created_at, amount, method: input.method, reason: input.reason, restock: input.restock, units: parts.reduce((sum, part) => sum + part.qty, 0), items: parts.map(part => ({ itemId: part.line.id, qty: part.qty, amount: part.amount })) };
    });
    try {
      await notify({ type: 'refund', severity: 'warning', title: `Refund LKR ${result.amount.toLocaleString('en-US', { minimumFractionDigits: 2 })} on sale #DM-${result.saleNumber}`,
        body: `${result.units} ${result.units === 1 ? 'item' : 'items'} - ${result.method} - ${req.user.name} - ${result.reason}`, page: 'sales', actorId: req.user.sub });
    } catch (error) { console.error('Notification failed:', error.message); }
    res.status(201).json({ data: { ...result, saleNumber: Number(result.saleNumber), cashier: req.user.name } });
  } catch (error) { next(error); }
});

export default router;
