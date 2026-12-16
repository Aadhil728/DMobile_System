// One-off: moves images saved on this computer (server/uploads) into Supabase Storage and rewrites the database to the new URLs.
// Needs SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY in .env. Safe to run twice (already-moved rows are skipped).
//   npm run storage:migrate
import 'dotenv/config';
import fs from 'node:fs/promises';
import path from 'node:path';
import { pool } from '../db.js';
import { storageMode, storeBuffer, uploadsDir } from '../lib.js';

const MIME = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp' };
if (!storageMode().startsWith('Supabase')) { console.error('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env first.'); process.exit(1); }

const moved = new Map();   // "/uploads/x.webp" -> new URL (one upload even if two rows share a file)
async function move(localPath) {
  if (moved.has(localPath)) return moved.get(localPath);
  const name = path.basename(localPath);
  let buffer;
  try { buffer = await fs.readFile(path.join(uploadsDir, name)); }
  catch { console.warn(`  missing file, skipped: ${name}`); return null; }
  const url = await storeBuffer(name, buffer, MIME[path.extname(name).toLowerCase()] || 'application/octet-stream');
  moved.set(localPath, url);
  return url;
}

try {
  console.log(`Moving local images to ${storageMode()} ...`);
  let count = 0;
  for (const table of ['products', 'product_variants']) {
    const { rows } = await pool.query(`SELECT id, image_path FROM ${table} WHERE image_path LIKE '/uploads/%'`);
    for (const row of rows) { const url = await move(row.image_path); if (url) { await pool.query(`UPDATE ${table} SET image_path=$2 WHERE id=$1`, [row.id, url]); count++; } }
  }
  const { rows: [shop] } = await pool.query(`SELECT value FROM settings WHERE key='shop'`);
  if (shop?.value?.logo?.startsWith('/uploads/')) {
    const url = await move(shop.value.logo);
    if (url) { await pool.query(`UPDATE settings SET value=jsonb_set(value,'{logo}',to_jsonb($1::text)) WHERE key='shop'`, [url]); count++; }
  }
  console.log(`Done: ${count} image reference(s) moved. The files in server/uploads can now be deleted.`);
} finally { await pool.end(); }
