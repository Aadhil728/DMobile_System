import pg from 'pg';
import 'dotenv/config';

if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required. Copy .env.example to .env.');
const target = new URL(process.env.DATABASE_URL);
const database = decodeURIComponent(target.pathname.slice(1));
if (!/^[a-zA-Z0-9_]+$/.test(database)) throw new Error('Database name may contain only letters, numbers, and underscores.');
target.pathname = '/postgres';
const client = new pg.Client({ connectionString: target.toString() });
try {
  await client.connect();
  const exists = await client.query('SELECT 1 FROM pg_database WHERE datname=$1', [database]);
  if (exists.rowCount) console.log(`Database ${database} already exists.`);
  else { await client.query(`CREATE DATABASE "${database}"`); console.log(`Created database ${database}.`); }
} finally { await client.end(); }
