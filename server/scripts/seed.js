import bcrypt from 'bcryptjs';
import 'dotenv/config';
import { pool } from '../db.js';

const email = process.env.SEED_ADMIN_EMAIL || 'admin@dmobile.store';
const password = process.env.SEED_ADMIN_PASSWORD;
if (!password || password === 'ChangeMe123!') throw new Error('Set a secure SEED_ADMIN_PASSWORD in .env before seeding.');
try {
  const hash = await bcrypt.hash(password, 12);
  await pool.query(`INSERT INTO users(name,email,password_hash,role) VALUES($1,$2,$3,'admin') ON CONFLICT(email) DO UPDATE SET name=EXCLUDED.name,password_hash=EXCLUDED.password_hash,is_active=true`, [process.env.SEED_ADMIN_NAME || 'Store Administrator', email, hash]);
  console.log(`Administrator ready: ${email}`);
} finally { await pool.end(); }
