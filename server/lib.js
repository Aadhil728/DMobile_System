import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

export const uploadsDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), 'uploads');
export const TAX_RATE = Number(process.env.TAX_RATE ?? 0)   // the shop charges no tax; set TAX_RATE in .env only if that changes;

const MIME = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' };
const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

/** Saves a base64 data URL as a file under /uploads and returns its public path. */
export async function saveImage(dataUrl) {
  const match = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl || '');
  if (!match) throw Object.assign(new Error('Unsupported image'), { status: 400 });
  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length > MAX_IMAGE_BYTES) throw Object.assign(new Error('Image too large'), { status: 400 });
  await fs.mkdir(uploadsDir, { recursive: true });
  const name = `${crypto.randomUUID()}.${MIME[match[1]]}`;
  await fs.writeFile(path.join(uploadsDir, name), buffer);
  return `/uploads/${name}`;
}

export async function deleteImage(publicPath) {
  if (!publicPath?.startsWith('/uploads/')) return;
  await fs.unlink(path.join(uploadsDir, path.basename(publicPath))).catch(() => {});
}
