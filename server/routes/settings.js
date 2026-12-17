import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { saveImage, deleteImage } from '../lib.js';

const router = Router();
router.use(requireAuth);

export const SHOP_DEFAULTS = {
  name: 'DMOBILE',
  tagline: 'Mobile phones · Accessories · Repairs',
  address: 'DMobile shop location',
  phone: '',
  whatsapp: '+94 78 284 6006',
  mapsUrl: 'https://maps.app.goo.gl/VvGib5egPQe6vf81A',
  footer: 'Thank you for shopping with us.',
  note: 'Please keep this receipt for warranty and service claims.',
  logo: '/logo.jpeg',
};

const read = async () => {
  const { rows } = await pool.query(`SELECT value FROM settings WHERE key='shop'`);
  const shop = { ...SHOP_DEFAULTS, ...(rows[0]?.value || {}) };
  if (!shop.address) shop.address = SHOP_DEFAULTS.address;
  if (!shop.whatsapp) shop.whatsapp = SHOP_DEFAULTS.whatsapp;
  if (!shop.mapsUrl) shop.mapsUrl = SHOP_DEFAULTS.mapsUrl;
  if (shop.logo === '/UI%20Design/Logo.jpeg') shop.logo = SHOP_DEFAULTS.logo;   // old default path
  return shop;
};

const text = max => z.string().trim().max(max);
const shopSchema = z.object({
  name: text(60).min(1, 'Enter the shop name'),
  tagline: text(100), address: text(200), phone: text(40), whatsapp: text(40), mapsUrl: z.string().trim().url('Enter a valid Google Maps link').max(500).optional().default(SHOP_DEFAULTS.mapsUrl), footer: text(120), note: text(200),
  // undefined = keep the logo, '' = back to the default, data URL = new upload
  logo: z.string().max(4_000_000).optional(),
});

router.get('/shop', async (_req, res, next) => {
  try { res.json({ data: await read() }); } catch (error) { next(error); }
});

router.put('/shop', requireRole('admin', 'manager'), async (req, res, next) => {
  try {
    const input = shopSchema.parse(req.body);
    const current = await read();
    let logo = current.logo;
    if (input.logo === '') logo = SHOP_DEFAULTS.logo;
    else if (input.logo?.startsWith('data:')) logo = await saveImage(input.logo);
    if (logo !== current.logo) await deleteImage(current.logo).catch(() => {});
    const next = { name: input.name, tagline: input.tagline, address: input.address, phone: input.phone, whatsapp: input.whatsapp, mapsUrl: input.mapsUrl, footer: input.footer, note: input.note, logo };
    await pool.query(`INSERT INTO settings(key,value) VALUES('shop',$1::jsonb) ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value,updated_at=now()`, [JSON.stringify(next)]);
    res.json({ data: next });
  } catch (error) { next(error); }
});

export default router;
