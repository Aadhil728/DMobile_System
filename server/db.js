import { readFileSync } from 'node:fs';
import pg from 'pg';
import 'dotenv/config';

const { Pool } = pg;
if (!process.env.DATABASE_URL) console.warn('DATABASE_URL is not configured. Copy .env.example to .env.');

// Hosted databases (Supabase, Neon, Render...) require an encrypted connection; a local PostgreSQL does not.
// DATABASE_SSL=true forces it, DATABASE_SSL=false disables it; by default it turns on for any host that is not localhost.
// DATABASE_SSL_CA=<path to the provider's CA certificate> verifies the server certificate (recommended); without it the connection is encrypted but not verified.
function sslOptions() {
  const flag = process.env.DATABASE_SSL;
  if (flag === 'false') return undefined;
  let remote = false;
  try { remote = !['localhost', '127.0.0.1', '::1'].includes(new URL(process.env.DATABASE_URL).hostname); } catch { /* bad URL is reported by pg */ }
  if (flag !== 'true' && !remote) return undefined;
  return process.env.DATABASE_SSL_CA ? { ca: readFileSync(process.env.DATABASE_SSL_CA, 'utf8') } : { rejectUnauthorized: false };
}

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: sslOptions(),
  max: Number(process.env.DATABASE_POOL_MAX) || 10,   // Supabase's pooler allows a limited number of connections per project; lower this if you see "too many clients"
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 5_000,
});

pool.on('error', error => console.error('Unexpected PostgreSQL pool error', error));

export async function withTransaction(callback) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}
