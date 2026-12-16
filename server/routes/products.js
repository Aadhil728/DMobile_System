import { Router } from 'express';
import { z } from 'zod';
import { pool, withTransaction } from '../db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { randomUUID } from 'node:crypto';
import { saveImage, deleteImage } from '../lib.js';
import { reservedSql } from '../orders.js';

const router = Router();
router.use(requireAuth);

const imageField = z.string().max(3_000_000).nullish();   // a data URL when a new image was chosen
const variantSchema = z.object({
  id: z.string().uuid().optional(),
  options: z.record(z.string(), z.string().trim().max(60)).default({}),
  barcode: z.string().trim().max(100).default(''),   // optional for IMEI-tracked variants (a SKU is generated)
  imeis: z.array(z.string().trim().regex(/^[A-Za-z0-9-]{6,30}$/, 'An IMEI / serial number may only contain letters, digits and dashes (6 to 30 characters)')).max(500).optional(),
  costPrice: z.number().nonnegative().default(0),
  sellingPrice: z.number().nonnegative(),
  stock: z.number().int().nonnegative().default(0),
  imageData: imageField,
  removeImage: z.boolean().optional().default(false),
});
const productSchema = z.object({
  name: z.string().trim().min(2).max(160),
  brand: z.string().trim().max(80).optional().default(''),
  category: z.string().trim().max(80).optional().default(''),
  description: z.string().trim().max(300).optional().default(''),
  type: z.string().trim().min(2).max(80),
  imeiTracked: z.boolean().default(false),
  publish: z.boolean().default(true),
  optionNames: z.array(z.string().trim().min(1).max(40)).max(3).default([]),
  variants: z.array(variantSchema).min(1).max(100),
  imageData: imageField,
  removeImage: z.boolean().optional().default(false),
});

const bad = message => Object.assign(new Error(message), { status: 400 });
const labelFor = (names, options) => names.map(name => options[name]).filter(Boolean).join(' · ');

const imeiKey = value => value.trim().toUpperCase();

function validateVariants(input) {
  const codes = new Set(), combos = new Set(), seenImeis = new Set();
  if (!input.optionNames.length && input.variants.length > 1) throw bad('Add option names (such as Storage or Colour) to create more than one variant.');
  if (new Set(input.optionNames.map(name => name.toLowerCase())).size !== input.optionNames.length) throw bad('Option names must be different from each other.');
  for (const variant of input.variants) {
    if (!variant.barcode) {
      if (!input.imeiTracked) throw bad('Every variant needs a barcode.');
      variant.barcode = `SKU-${randomUUID().slice(0, 8).toUpperCase()}`;   // tracked phones are sold by IMEI; the SKU is just an internal code
    }
    for (const imei of variant.imeis || []) {
      const key = imeiKey(imei);
      if (seenImeis.has(key)) throw bad(`IMEI ${imei} is listed more than once.`);
      seenImeis.add(key);
    }
    const code = variant.barcode.toLowerCase();
    if (codes.has(code)) throw bad(`Barcode ${variant.barcode} is used by more than one variant.`);
    codes.add(code);
    for (const name of input.optionNames) if (!variant.options[name]?.trim()) throw bad(`Every variant needs a value for ${name}.`);
    const combo = labelFor(input.optionNames, variant.options).toLowerCase();
    if (combos.has(combo)) throw bad(`Two variants are both "${labelFor(input.optionNames, variant.options)}".`);
    combos.add(combo);
  }
}

const SELECT = `SELECT p.id,p.name,p.brand,p.category,p.description,p.type,p.imei_tracked,p.publish,p.image_path,p.option_names,p.created_at,
  COALESCE((SELECT json_agg(json_build_object('id',v.id,'label',v.label,'options',v.options,'code',v.barcode,'cost',v.cost_price::float8,'price',v.selling_price::float8,
    'imageUrl',COALESCE(v.image_path,''),'imeis',COALESCE((SELECT json_agg(u.imei ORDER BY u.received_at,u.imei) FROM inventory_units u WHERE u.variant_id=v.id AND u.status='available'),'[]'::json),'onHand',COALESCE((SELECT SUM(sm.quantity) FROM stock_movements sm WHERE sm.variant_id=v.id),0)::int,'reserved',${reservedSql('v.id', 'NULL')},
    'stock',GREATEST(0,COALESCE((SELECT SUM(sm.quantity) FROM stock_movements sm WHERE sm.variant_id=v.id),0)::int - ${reservedSql('v.id', 'NULL')})) ORDER BY v.position,v.created_at)
    FROM product_variants v WHERE v.product_id=p.id AND v.is_active),'[]'::json) AS variants
  FROM products p`;

const present = row => {
  const variants = row.variants;
  const prices = variants.map(variant => variant.price);
  return {
    id: row.id, name: row.name, brand: row.brand || '', category: row.category || '', detail: row.description || '', condition: row.type,
    imeiTracked: row.imei_tracked, publish: row.publish, imageUrl: row.image_path || '', optionNames: row.option_names || [], createdAt: row.created_at,
    variants, stock: variants.reduce((sum, variant) => sum + variant.stock, 0),
    price: prices.length ? Math.min(...prices) : 0, priceMax: prices.length ? Math.max(...prices) : 0,
    codes: variants.map(variant => variant.code),
    code: variants.length === 1 ? variants[0].code : `${variants.length} variants`,
  };
};

/**
 * Make the IMEIs in stock for one variant equal the list from the form. New IMEIs are received (+1 purchase),
 * removed ones are written off (-1 adjustment) - never deleted, so history keeps pointing at them.
 */
async function syncUnits(client, { productId, variantId, imeis, cost, userId }) {
  const wanted = [...new Set((imeis || []).map(imeiKey))];
  const { rows: have } = await client.query(`SELECT id,imei FROM inventory_units WHERE variant_id=$1 AND status='available'`, [variantId]);
  const haveSet = new Set(have.map(unit => unit.imei));
  const move = (quantity, type, unitId, note) => client.query(
    `INSERT INTO stock_movements(product_id,variant_id,inventory_unit_id,quantity,movement_type,reference_type,notes,created_by) VALUES($1,$2,$3,$4,$5,'product',$6,$7)`,
    [productId, variantId, unitId, quantity, type, note, userId]);
  for (const unit of have) if (!wanted.includes(unit.imei)) {
    await client.query(`UPDATE inventory_units SET status='returned' WHERE id=$1`, [unit.id]);
    await move(-1, 'adjustment', unit.id, 'IMEI removed from stock');
  }
  for (const imei of wanted) if (!haveSet.has(imei)) {
    const { rows: [old] } = await client.query(`SELECT id,status FROM inventory_units WHERE imei=$1 FOR UPDATE`, [imei]);
    let unitId;
    if (old) {
      if (old.status !== 'returned') throw Object.assign(new Error(`IMEI ${imei} is already ${old.status === 'sold' ? 'sold (refund that sale first)' : 'in stock'}.`), { status: 409 });
      await client.query(`UPDATE inventory_units SET status='available',product_id=$2,variant_id=$3,sale_item_id=NULL,sold_at=NULL,cost_price=$4,received_at=now(),received_by=$5 WHERE id=$1`, [old.id, productId, variantId, cost, userId]);
      unitId = old.id;
    } else {
      ({ rows: [{ id: unitId }] } = await client.query(`INSERT INTO inventory_units(product_id,variant_id,imei,status,cost_price,received_by) VALUES($1,$2,$3,'available',$4,$5) RETURNING id`, [productId, variantId, imei, cost, userId]));
    }
    await move(1, 'purchase', unitId, 'IMEI received');
  }
  // Converting a product that already had a plain stock count: make the count equal the number of IMEIs.
  const { rows: [{ stock }] } = await client.query(`SELECT COALESCE(SUM(quantity),0)::int AS stock FROM stock_movements WHERE variant_id=$1`, [variantId]);
  if (stock !== wanted.length) await move(wanted.length - stock, 'adjustment', null, 'Stock set from the IMEI list');
}

async function findOne(client, id) {
  const { rows } = await client.query(`${SELECT} WHERE p.id=$1 AND p.is_active`, [id]);
  return rows[0] ? present(rows[0]) : null;
}

router.get('/', async (_req, res, next) => {
  try {
    const { rows } = await pool.query(`${SELECT} WHERE p.is_active ORDER BY p.created_at DESC`);
    res.json({ data: rows.map(present) });
  } catch (error) { next(error); }
});

router.post('/', requireRole('admin', 'manager'), async (req, res, next) => {
  const written = [];
  try {
    const input = productSchema.parse(req.body);
    validateVariants(input);
    const productImage = input.imageData ? await saveImage(input.imageData) : null;
    if (productImage) written.push(productImage);
    const variantImages = [];
    for (const variant of input.variants) {
      const path = variant.imageData ? await saveImage(variant.imageData) : null;
      if (path) written.push(path);
      variantImages.push(path);
    }
    const id = await withTransaction(async client => {
      const { rows: [product] } = await client.query(
        `INSERT INTO products(name,brand,category,description,type,imei_tracked,publish,image_path,option_names,created_by) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id`,
        [input.name, input.brand, input.category, input.description, input.type, input.imeiTracked, input.publish, productImage, input.optionNames, req.user.sub]);
      for (const [index, variant] of input.variants.entries()) {
        const { rows: [created] } = await client.query(
          `INSERT INTO product_variants(product_id,label,options,barcode,cost_price,selling_price,image_path,position) VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`,
          [product.id, labelFor(input.optionNames, variant.options), variant.options, variant.barcode, variant.costPrice, variant.sellingPrice, variantImages[index], index]);
        if (input.imeiTracked) await syncUnits(client, { productId: product.id, variantId: created.id, imeis: variant.imeis, cost: variant.costPrice, userId: req.user.sub });
        else if (variant.stock > 0) await client.query(`INSERT INTO stock_movements(product_id,variant_id,quantity,movement_type,reference_type,notes,created_by) VALUES($1,$2,$3,'opening','product','Opening stock',$4)`, [product.id, created.id, variant.stock, req.user.sub]);
      }
      return product.id;
    });
    res.status(201).json({ data: await findOne(pool, id) });
  } catch (error) { await Promise.all(written.map(deleteImage)); next(error); }
});

router.put('/:id', requireRole('admin', 'manager'), async (req, res, next) => {
  const written = [], obsolete = [];
  try {
    const input = productSchema.parse(req.body);
    validateVariants(input);
    const before = await findOne(pool, req.params.id);
    if (!before) return res.status(404).json({ error: 'Product not found' });
    if (before.imeiTracked && !input.imeiTracked && before.variants.some(variant => variant.imeis?.length)) throw bad('IMEI tracking cannot be turned off while phones are in stock. Remove their IMEIs or sell them first.');
    const existing = new Map(before.variants.map(variant => [variant.id, variant]));
    for (const variant of input.variants) if (variant.id && !existing.has(variant.id)) throw bad('A variant in this form no longer exists. Reload and try again.');

    const productImage = input.imageData ? await saveImage(input.imageData) : (input.removeImage ? null : before.imageUrl || null);
    if (input.imageData) written.push(productImage);
    if (before.imageUrl && before.imageUrl !== productImage) obsolete.push(before.imageUrl);
    const images = [];
    for (const variant of input.variants) {
      const old = variant.id ? existing.get(variant.id).imageUrl || null : null;
      const path = variant.imageData ? await saveImage(variant.imageData) : (variant.removeImage ? null : old);
      if (variant.imageData) written.push(path);
      if (old && old !== path) obsolete.push(old);
      images.push(path);
    }
    const keep = new Set(input.variants.map(variant => variant.id).filter(Boolean));
    for (const old of before.variants) if (!keep.has(old.id) && old.imageUrl) obsolete.push(old.imageUrl);

    await withTransaction(async client => {
      await client.query(
        `UPDATE products SET name=$2,brand=$3,category=$4,description=$5,type=$6,imei_tracked=$7,publish=$8,image_path=$9,option_names=$10,updated_at=now() WHERE id=$1`,
        [req.params.id, input.name, input.brand, input.category, input.description, input.type, input.imeiTracked, input.publish, productImage, input.optionNames]);
      // Variants removed from the form are hidden, not deleted, so past sales keep their history.
      for (const old of before.variants) if (!keep.has(old.id)) await client.query(`UPDATE product_variants SET is_active=false,barcode=left(barcode,88)||'~del-'||left(id::text,8),updated_at=now() WHERE id=$1`, [old.id]);
      for (const [index, variant] of input.variants.entries()) {
        const label = labelFor(input.optionNames, variant.options);
        if (variant.id) {
          await client.query(`UPDATE product_variants SET label=$2,options=$3,barcode=$4,cost_price=$5,selling_price=$6,image_path=$7,position=$8,updated_at=now() WHERE id=$1`, [variant.id, label, variant.options, variant.barcode, variant.costPrice, variant.sellingPrice, images[index], index]);
          const delta = variant.stock - existing.get(variant.id).onHand;
          if (input.imeiTracked) await syncUnits(client, { productId: req.params.id, variantId: variant.id, imeis: variant.imeis, cost: variant.costPrice, userId: req.user.sub });
          else if (delta !== 0) await client.query(`INSERT INTO stock_movements(product_id,variant_id,quantity,movement_type,reference_type,notes,created_by) VALUES($1,$2,$3,'adjustment','product','Manual stock edit',$4)`, [req.params.id, variant.id, delta, req.user.sub]);
        } else {
          const { rows: [created] } = await client.query(`INSERT INTO product_variants(product_id,label,options,barcode,cost_price,selling_price,image_path,position) VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`, [req.params.id, label, variant.options, variant.barcode, variant.costPrice, variant.sellingPrice, images[index], index]);
          if (input.imeiTracked) await syncUnits(client, { productId: req.params.id, variantId: created.id, imeis: variant.imeis, cost: variant.costPrice, userId: req.user.sub });
          else if (variant.stock > 0) await client.query(`INSERT INTO stock_movements(product_id,variant_id,quantity,movement_type,reference_type,notes,created_by) VALUES($1,$2,$3,'opening','product','Opening stock',$4)`, [req.params.id, created.id, variant.stock, req.user.sub]);
        }
      }
    });
    await Promise.all(obsolete.map(deleteImage));
    res.json({ data: await findOne(pool, req.params.id) });
  } catch (error) { await Promise.all(written.map(deleteImage)); next(error); }
});

// Soft delete: sales and stock history keep referencing the product and its variants.
router.delete('/:id', requireRole('admin', 'manager'), async (req, res, next) => {
  try {
    const found = await withTransaction(async client => {
      const { rowCount } = await client.query('UPDATE products SET is_active=false,updated_at=now() WHERE id=$1 AND is_active', [req.params.id]);
      if (!rowCount) return false;
      await client.query(`UPDATE product_variants SET is_active=false,barcode=left(barcode,88)||'~del-'||left(id::text,8),updated_at=now() WHERE product_id=$1 AND is_active`, [req.params.id]);
      return true;
    });
    if (!found) return res.status(404).json({ error: 'Product not found' });
    res.status(204).end();
  } catch (error) { next(error); }
});

export default router;
