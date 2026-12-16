import { Router } from 'express';
import { z } from 'zod';
import { pool, withTransaction } from '../db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { notify } from '../notifications.js';

const router = Router();
router.use(requireAuth);

const STATUSES = ['Received', 'Diagnosing', 'Awaiting parts', 'In repair', 'Ready for pickup', 'Completed', 'Collected'];
const PRIORITIES = ['Normal', 'High', 'Urgent'];
const toDb = label => label.toLowerCase().replaceAll(' ', '_');
const fromDb = (value, labels) => labels.find(label => toDb(label) === value) || value;

const repairSchema = z.object({
  customer: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(5).max(40),
  device: z.string().trim().min(2).max(160),
  imei: z.string().trim().min(2).max(100),
  service: z.string().trim().min(2).max(500),
  priority: z.enum(PRIORITIES).default('Normal'),
  technician: z.string().trim().max(80).default('Unassigned'),
  status: z.enum(STATUSES).default('Received'),
  due: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  fee: z.number().nonnegative().default(0),
});

const SELECT = `SELECT ticket_number,customer_name,customer_phone,device_model,imei_or_serial,reported_issue,status,priority,technician_name,
  estimated_fee::float8 AS fee,to_char(promised_at,'YYYY-MM-DD') AS due,to_char(created_at,'YYYY-MM-DD') AS received FROM repair_tickets`;

const present = row => ({
  id: Number(row.ticket_number), customer: row.customer_name, phone: row.customer_phone, device: row.device_model, imei: row.imei_or_serial,
  service: row.reported_issue, status: fromDb(row.status, STATUSES), priority: fromDb(row.priority, PRIORITIES),
  technician: row.technician_name || 'Unassigned', fee: row.fee, due: row.due, received: row.received,
});

const ticketNumber = req => { const value = Number(req.params.number); return Number.isInteger(value) ? value : -1; };

router.get('/', async (_req, res, next) => {
  try { const { rows } = await pool.query(`${SELECT} ORDER BY ticket_number DESC`); res.json({ data: rows.map(present) }); }
  catch (error) { next(error); }
});

router.post('/', async (req, res, next) => {
  try {
    const input = repairSchema.parse(req.body);
    const row = await withTransaction(async client => {
      const { rows } = await client.query(
        `INSERT INTO repair_tickets(customer_name,customer_phone,device_model,imei_or_serial,reported_issue,priority,technician_name,status,promised_at,estimated_fee,created_by)
         VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING id,ticket_number`,
        [input.customer, input.phone, input.device, input.imei, input.service, toDb(input.priority), input.technician, toDb(input.status), input.due, input.fee, req.user.sub]);
      await client.query(`INSERT INTO repair_status_history(repair_ticket_id,to_status,note,changed_by) VALUES($1,$2,'Ticket created',$3)`, [rows[0].id, toDb(input.status), req.user.sub]);
      return rows[0];
    });
    const { rows } = await pool.query(`${SELECT} WHERE ticket_number=$1`, [row.ticket_number]);
    const created = present(rows[0]);
    notify({ type: 'repair_new', severity: 'info', title: `New repair #REP-${created.id} · ${created.device}`, body: `${created.customer} · ${created.service}`, page: 'repairs', actorId: req.user.sub }).catch(() => {});
    res.status(201).json({ data: created });
  } catch (error) { next(error); }
});

router.put('/:number', async (req, res, next) => {
  try {
    const input = repairSchema.parse(req.body);
    const number = ticketNumber(req);
    const found = await withTransaction(async client => {
      const { rows: [current] } = await client.query('SELECT id,status FROM repair_tickets WHERE ticket_number=$1 FOR UPDATE', [number]);
      if (!current) return false;
      await client.query(
        `UPDATE repair_tickets SET customer_name=$2,customer_phone=$3,device_model=$4,imei_or_serial=$5,reported_issue=$6,priority=$7,technician_name=$8,status=$9,promised_at=$10,estimated_fee=$11,updated_at=now() WHERE id=$1`,
        [current.id, input.customer, input.phone, input.device, input.imei, input.service, toDb(input.priority), input.technician, toDb(input.status), input.due, input.fee]);
      if (current.status !== toDb(input.status)) await client.query(`INSERT INTO repair_status_history(repair_ticket_id,from_status,to_status,changed_by) VALUES($1,$2,$3,$4)`, [current.id, current.status, toDb(input.status), req.user.sub]);
      return true;
    });
    if (!found) return res.status(404).json({ error: 'Repair ticket not found' });
    const { rows } = await pool.query(`${SELECT} WHERE ticket_number=$1`, [number]);
    res.json({ data: present(rows[0]) });
  } catch (error) { next(error); }
});

router.patch('/:number/status', async (req, res, next) => {
  try {
    const { status } = z.object({ status: z.enum(STATUSES) }).parse(req.body);
    const number = ticketNumber(req);
    const found = await withTransaction(async client => {
      const { rows: [current] } = await client.query('SELECT id,status FROM repair_tickets WHERE ticket_number=$1 FOR UPDATE', [number]);
      if (!current) return false;
      const changed = current.status !== toDb(status);
      if (changed) {
        await client.query(`UPDATE repair_tickets SET status=$2::repair_status,completed_at=CASE WHEN $2::text='completed' THEN now() ELSE completed_at END,collected_at=CASE WHEN $2::text='collected' THEN now() ELSE collected_at END,updated_at=now() WHERE id=$1`, [current.id, toDb(status)]);
        await client.query(`INSERT INTO repair_status_history(repair_ticket_id,from_status,to_status,changed_by) VALUES($1,$2,$3,$4)`, [current.id, current.status, toDb(status), req.user.sub]);
      }
      return { changed };
    });
    if (!found) return res.status(404).json({ error: 'Repair ticket not found' });
    const { rows } = await pool.query(`${SELECT} WHERE ticket_number=$1`, [number]);
    const ticket = present(rows[0]);
    if (found.changed) {
      const ready = status === 'Ready for pickup';
      notify({ type: ready ? 'repair_ready' : 'repair_status', severity: ready ? 'success' : 'info', title: ready ? `Ready for pickup: #REP-${ticket.id} · ${ticket.device}` : `Repair #REP-${ticket.id} is now ${status}`,
        body: ready ? `Tell ${ticket.customer} (${ticket.phone}) the device can be collected.` : `${ticket.device} · ${ticket.customer}`, page: 'repairs', actorId: req.user.sub }).catch(() => {});
    }
    res.json({ data: ticket });
  } catch (error) { next(error); }
});

router.delete('/:number', requireRole('admin', 'manager'), async (req, res, next) => {
  try {
    const { rowCount } = await pool.query('DELETE FROM repair_tickets WHERE ticket_number=$1', [ticketNumber(req)]);
    if (!rowCount) return res.status(404).json({ error: 'Repair ticket not found' });
    res.status(204).end();
  } catch (error) { next(error); }
});

export default router;
