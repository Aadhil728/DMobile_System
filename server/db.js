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

// Migration 011 (sales.public_token) may not have been applied to a hosted database yet. The API self-heals it on first use.
// Statements match server/migrations/011_sale_public_token.sql and run one at a time so they are safe on Supabase's transaction pooler.
const PUBLIC_TOKEN_STATEMENTS = [
  `ALTER TABLE sales ADD COLUMN IF NOT EXISTS public_token varchar(32)`,
  `UPDATE sales SET public_token = encode(gen_random_bytes(16), 'hex') WHERE public_token IS NULL`,
  `ALTER TABLE sales ALTER COLUMN public_token SET DEFAULT encode(gen_random_bytes(16), 'hex')`,
  `ALTER TABLE sales ALTER COLUMN public_token SET NOT NULL`,
  `CREATE UNIQUE INDEX IF NOT EXISTS sales_public_token_idx ON sales(public_token)`,
];

let schemaReady = null;   // memoized promise; cleared on failure so a later request retries

export function ensureSchema() {
  if (!schemaReady) {
    schemaReady = applySchema().catch(error => {
      schemaReady = null;
      throw error;
    });
  }
  return schemaReady;
}

async function applySchema() {
  const { rowCount } = await pool.query(
    `SELECT 1 FROM information_schema.columns WHERE table_schema=current_schema() AND table_name='sales' AND column_name='public_token'`);
  if (rowCount) return;
  console.warn('Database schema is missing sales.public_token - applying migration 011_sale_public_token.sql');
  for (const sql of PUBLIC_TOKEN_STATEMENTS) await pool.query(sql);
  // Record it so `npm run db:migrate` skips it later (the table is optional on a brand-new database).
  try {
    const { rows: [table] } = await pool.query(`SELECT to_regclass('schema_migrations') IS NOT NULL AS present`);
    if (table?.present) await pool.query(`INSERT INTO schema_migrations(name) VALUES('011_sale_public_token.sql') ON CONFLICT (name) DO NOTHING`);
  } catch (error) {
    console.warn('Could not record 011_sale_public_token.sql in schema_migrations:', error.message);
  }
}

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
