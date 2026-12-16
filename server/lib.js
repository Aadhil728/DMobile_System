import 'dotenv/config';
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

export const uploadsDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), 'uploads');
export const TAX_RATE = Number(process.env.TAX_RATE ?? 0)   // the shop charges no tax; set TAX_RATE in .env only if that changes;

const MIME = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' };
const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

// ---- Where images are kept -------------------------------------------------------------------------------------------
// With SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY set, images go to a public Supabase Storage bucket and the database stores the full
// https URL. Without them they are written to server/uploads and the database stores "/uploads/<name>" (fine for one computer,
// but most hosting platforms erase that folder on every redeploy). The service key stays on the server - never in the website code.
const storage = () => {
  const url = (process.env.SUPABASE_URL || '').trim().replace(/\/$/, '');
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  const bucket = (process.env.SUPABASE_BUCKET || 'uploads').trim();
  return { on: Boolean(url && key), url, key, bucket, publicBase: `${url}/storage/v1/object/public/${bucket}/` };
};
export const storageMode = () => storage().on ? `Supabase Storage (bucket "${storage().bucket}")` : 'local disk (server/uploads)';

// Legacy JWT keys also go in Authorization; the newer "sb_secret_..." keys are not JWTs and must only be sent as apikey.
const storageHeaders = (extra = {}) => { const { key } = storage(); return { apikey: key, ...(key.startsWith('eyJ') ? { Authorization: `Bearer ${key}` } : {}), ...extra }; };
const storageFail = (what, status, body) => { console.error(`Supabase Storage: ${what} failed (${status}) ${String(body).slice(0, 300)}`); return Object.assign(new Error('Could not store the image. Please try again.'), { status: 502 }); };

let bucketReady = null;
function ensureBucket() {
  const { url, bucket } = storage();
  bucketReady ||= (async () => {
    const response = await fetch(`${url}/storage/v1/bucket`, { method: 'POST', headers: storageHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ id: bucket, name: bucket, public: true, file_size_limit: MAX_IMAGE_BYTES, allowed_mime_types: Object.keys(MIME) }) });
    const text = await response.text();
    if (!response.ok && !/already exists|Duplicate/i.test(text)) throw storageFail('creating the bucket', response.status, text);
  })().catch(error => { bucketReady = null; throw error; });
  return bucketReady;
}

/** Stores raw bytes under a file name and returns the value to keep in the database. */
export async function storeBuffer(name, buffer, mime) {
  const config = storage();
  if (!config.on) {
    await fs.mkdir(uploadsDir, { recursive: true });
    await fs.writeFile(path.join(uploadsDir, name), buffer);
    return `/uploads/${name}`;
  }
  await ensureBucket();
  const response = await fetch(`${config.url}/storage/v1/object/${config.bucket}/${name}`, {
    method: 'POST', headers: storageHeaders({ 'Content-Type': mime, 'Cache-Control': 'max-age=31536000', 'x-upsert': 'false' }), body: buffer });
  if (!response.ok) throw storageFail('upload', response.status, await response.text());
  return `${config.publicBase}${name}`;
}

/** Saves a base64 data URL (png/jpeg/webp, max 2 MB) and returns what to store in the database. */
export async function saveImage(dataUrl) {
  const match = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl || '');
  if (!match) throw Object.assign(new Error('Unsupported image'), { status: 400 });
  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length > MAX_IMAGE_BYTES) throw Object.assign(new Error('Image too large'), { status: 400 });
  return storeBuffer(`${crypto.randomUUID()}.${MIME[match[1]]}`, buffer, match[1]);
}

/** Removes a stored image. Understands both Supabase URLs and local "/uploads/..." paths; anything else (e.g. the default logo) is ignored. */
export async function deleteImage(stored) {
  if (!stored) return;
  const config = storage();
  if (config.on && stored.startsWith(config.publicBase)) {
    const response = await fetch(`${config.url}/storage/v1/object/${config.bucket}/${stored.slice(config.publicBase.length)}`, { method: 'DELETE', headers: storageHeaders() }).catch(() => null);
    if (response && !response.ok) console.warn(`Supabase Storage: delete failed (${response.status})`);
    return;
  }
  if (stored.startsWith('/uploads/')) await fs.unlink(path.join(uploadsDir, path.basename(stored))).catch(() => {});
}
