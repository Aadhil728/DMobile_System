import { Router } from 'express';
import { pool } from '../db.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

// Warranty / history lookup: where is this IMEI, and did we sell it? ?imei=...
router.get('/lookup', async (req, res, next) => {
  try {
    const imei = String(req.query.imei || '').trim().toUpperCase();
    if (imei.length < 6) return res.status(400).json({ error: 'Enter at least 6 characters of the IMEI' });
    const { rows } = await pool.query(
      `SELECT u.imei,u.status,u.received_at,u.sold_at,p.name AS product,v.label,
         (SELECT json_build_object('number',s.sale_number,'time',s.completed_at,'price',si.unit_price::float8,
            'customer',(SELECT c.phone FROM customers c WHERE c.id=s.customer_id),'cashier',(SELECT us.name FROM users us WHERE us.id=s.created_by))
          FROM sale_items si JOIN sales s ON s.id=si.sale_id WHERE si.imei=u.imei ORDER BY s.completed_at DESC LIMIT 1) AS sale,
         EXISTS (SELECT 1 FROM sale_items si JOIN sale_return_items ri ON ri.sale_item_id=si.id WHERE si.imei=u.imei) AS was_refunded
       FROM inventory_units u JOIN products p ON p.id=u.product_id LEFT JOIN product_variants v ON v.id=u.variant_id
       WHERE u.imei=$1`, [imei]);
    if (!rows[0]) return res.status(404).json({ error: 'This IMEI is not in our records' });
    const row = rows[0];
    res.json({ data: { imei: row.imei, status: row.status, product: row.product, variant: row.label || '', receivedAt: row.received_at, soldAt: row.sold_at, sale: row.sale, wasRefunded: row.was_refunded } });
  } catch (error) { next(error); }
});

export default router;
