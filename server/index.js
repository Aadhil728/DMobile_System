import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { ZodError } from 'zod';
import 'dotenv/config';
import { pool } from './db.js';
import { requireAuth as requireAuthForOrders } from './middleware/auth.js';
import authRoutes from './routes/auth.js';
import productRoutes from './routes/products.js';
import repairRoutes from './routes/repairs.js';
import saleRoutes from './routes/sales.js';
import notificationRoutes from './routes/notifications.js';
import settingsRoutes from './routes/settings.js';
import unitRoutes from './routes/units.js';
import orderRoutes from './routes/orders.js';
import publicRoutes from './routes/public.js';
import { runScans } from './notifications.js';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { storageMode, uploadsDir } from './lib.js';

const app = express();
const port = Number(process.env.PORT || process.env.API_PORT) || 4000;   // hosts such as Render/Railway set PORT
app.disable('x-powered-by');
// Behind a TLS proxy / tunnel (nginx, Caddy, Cloudflare) the client address arrives in X-Forwarded-For. Without this every
// customer looks like the proxy and shares ONE rate limit. Set TRUST_PROXY=1 in .env when running behind exactly one proxy.
if (process.env.TRUST_PROXY) app.set('trust proxy', /^\d+$/.test(process.env.TRUST_PROXY) ? Number(process.env.TRUST_PROXY) : process.env.TRUST_PROXY);
app.use(cors({ origin: process.env.APP_ORIGIN || 'http://localhost:5173', credentials: true }));
app.use(express.json({ limit: '5mb' }));
app.use(cookieParser());

app.get('/api/health', async (_req, res) => {
  try { const { rows } = await pool.query('SELECT current_database() AS database,now() AS time'); res.json({ status: 'ok', ...rows[0] }); }
  catch (error) {
    // Only the error CODE is shown publicly (e.g. ECONNREFUSED = no DATABASE_URL, 28P01 = wrong password, ENOTFOUND = bad host); the message goes to the server log.
    console.error('Health check: database unavailable -', error.code || error.name, error.message);
    // A short, scrubbed message helps diagnose hosting problems (for example "Tenant or user not found"); anything that looks like a connection URL is removed.
    const detail = String(error.message || '').replace(/\w+:\/\/\S+/g, '[url]').replace(/\s+/g, ' ').slice(0, 120);
    res.status(503).json({ status: 'error', database: 'unavailable', code: error.code || error.name || 'UNKNOWN', detail });
  }
});
app.use('/api/public', publicRoutes);          // no login: the shop's public order link
app.use('/api/auth', authRoutes);
app.use('/api/products', productRoutes);
app.use('/api/repairs', repairRoutes);
app.use('/api/sales', saleRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/units', unitRoutes);
app.use('/api/orders', requireAuthForOrders, orderRoutes);
// Vercel Cron calls this once a day (see vercel.json) because a serverless app has no long-running timer. It needs CRON_SECRET.
app.get('/api/cron/scan', async (req, res, next) => {
  try {
    const secret = process.env.CRON_SECRET;
    if (!secret || req.headers.authorization !== `Bearer ${secret}`) return res.status(401).json({ error: 'Unauthorized' });
    await runScans();
    res.json({ ok: true });
  } catch (error) { next(error); }
});
app.use('/uploads', express.static(uploadsDir, { maxAge: '7d', immutable: true }));
// Production: serve the built app (npm run build) from this same server, so the PWA, the API and the
// session cookie share one origin. The service worker and manifest must never be cached by the browser.
const distDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');
if (fs.existsSync(path.join(distDir, 'index.html'))) {
  const noCache = (res, file) => { if (/(^|[\\/])(sw\.js|registerSW\.js|manifest\.webmanifest|index\.html)$/.test(file)) res.setHeader('Cache-Control', 'no-cache'); };
  app.use(express.static(distDir, { setHeaders: noCache, maxAge: '1h' }));
  app.get(/^\/(?!api\/|uploads\/).*/, (_req, res) => { res.setHeader('Cache-Control', 'no-cache'); res.sendFile(path.join(distDir, 'index.html')); });
}
app.use((error, req, res, _next) => {
  if (error instanceof ZodError) return res.status(400).json({ error: 'Validation failed', details: error.flatten() });
  if (error.code === '23505') return res.status(409).json({ error: 'A record with this barcode, IMEI, or email already exists' });
  if (error.status) return res.status(error.status).json({ error: error.message });
  if (error.code === '22P02') return res.status(404).json({ error: 'Record not found' });
  // Missing column/table: the hosted database is behind the code (migrations not run). Log the real error, tell the client what to do.
  if (error.code === '42703' || error.code === '42P01') {
    console.error(`Database schema is out of date [${error.code}] ${req.method} ${req.originalUrl}:`, error.message);
    return res.status(500).json({ error: 'The database schema is out of date. Run the database migrations and try again.' });
  }
  if (error.type === 'entity.too.large') return res.status(413).json({ error: 'Request too large' });
  console.error(`[${error.code || error.name || 'ERROR'}] ${req.method} ${req.originalUrl}`, error);
  res.status(500).json({ error: 'Internal server error' });
});

export default app;   // Vercel imports the app (api/index.js); locally and on normal hosts we start the server ourselves.

if (!process.env.VERCEL) {
  app.listen(port, () => {
    console.log(`DMobile API listening on http://localhost:${port}`);
    console.log(`Images are stored on: ${storageMode()}`);
    const scan = () => runScans().catch(error => console.error('Notification scan failed:', error.message));
    scan();
    setInterval(scan, 10 * 60 * 1000).unref();
  });
}
