import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { lowStockThreshold } from '../notifications.js';

const router = Router();
router.use(requireAuth);

// A user sees what is addressed to their role, plus (for cashiers) the sales they rang up.
const VISIBLE = `(n.roles @> ARRAY[$1]::text[] OR (n.type='sale' AND n.actor_id=$2))`;

router.get('/', async (req, res, next) => {
  try {
    const limit = Math.min(Number(req.query.limit) || 40, 100);
    const { rows } = await pool.query(
      `SELECT n.id,n.type,n.severity,n.title,n.body,n.link_page AS page,n.created_at AS "createdAt",(n.actor_id=$2) AS mine,(r.user_id IS NOT NULL) AS read
       FROM notifications n LEFT JOIN notification_reads r ON r.notification_id=n.id AND r.user_id=$2
       WHERE ${VISIBLE} ORDER BY n.id DESC LIMIT $3`, [req.user.role, req.user.sub, limit]);
    const { rows: [{ unread }] } = await pool.query(
      `SELECT count(*)::int AS unread FROM notifications n WHERE ${VISIBLE} AND NOT EXISTS (SELECT 1 FROM notification_reads r WHERE r.notification_id=n.id AND r.user_id=$2)`, [req.user.role, req.user.sub]);
    res.json({ data: { items: rows.map(row => ({ ...row, id: Number(row.id), mine: Boolean(row.mine) })), unread } });
  } catch (error) { next(error); }
});

router.post('/read-all', async (req, res, next) => {
  try {
    await pool.query(
      `INSERT INTO notification_reads(notification_id,user_id) SELECT n.id,$2 FROM notifications n WHERE ${VISIBLE} ON CONFLICT DO NOTHING`, [req.user.role, req.user.sub]);
    res.status(204).end();
  } catch (error) { next(error); }
});

router.get('/settings', async (_req, res, next) => {
  try { res.json({ data: { lowStockThreshold: await lowStockThreshold() } }); } catch (error) { next(error); }
});

router.put('/settings', requireRole('admin', 'manager'), async (req, res, next) => {
  try {
    const { lowStockThreshold: value } = z.object({ lowStockThreshold: z.coerce.number().int().min(0).max(1000) }).parse(req.body);
    await pool.query(`INSERT INTO settings(key,value) VALUES('low_stock_threshold',$1::jsonb) ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value,updated_at=now()`, [JSON.stringify(value)]);
    res.json({ data: { lowStockThreshold: value } });
  } catch (error) { next(error); }
});

router.post('/:id/read', async (req, res, next) => {
  try {
    await pool.query(
      `INSERT INTO notification_reads(notification_id,user_id) SELECT n.id,$2 FROM notifications n WHERE n.id=$3 AND ${VISIBLE} ON CONFLICT DO NOTHING`, [req.user.role, req.user.sub, req.params.id]);
    res.status(204).end();
  } catch (error) { next(error); }
});

export default router;
