// Add (or update) a staff login from the command line - there is no staff page in the app yet.
//   npm run db:add-user -- cashier@shop.lk cashier "Nimal Perera"
// Roles: admin, manager, cashier, technician. The password is typed when asked (it is not shown in the command or the shell history).
import 'dotenv/config';
import bcrypt from 'bcryptjs';
import readline from 'node:readline';
import { pool } from '../db.js';

const [email, role, ...nameParts] = process.argv.slice(2);
const name = nameParts.join(' ').trim();
const ROLES = ['admin', 'manager', 'cashier', 'technician'];
if (!email || !ROLES.includes(role) || !name) { console.error('Usage: npm run db:add-user -- <email> <admin|manager|cashier|technician> "<Full name>"'); process.exit(1); }

const ask = question => new Promise(resolve => {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
  rl._writeToOutput = text => { if (text.includes(question)) rl.output.write(text); else if (text === '\r\n' || text === '\n') rl.output.write(text); };
  rl.question(question, answer => { rl.close(); resolve(answer); });
});

try {
  const password = process.env.NEW_USER_PASSWORD || await ask('Password (min 10 characters): ');
  if (password.length < 10) throw new Error('Use at least 10 characters.');
  const hash = await bcrypt.hash(password, 12);
  await pool.query(`INSERT INTO users(name,email,password_hash,role) VALUES($1,$2,$3,$4::user_role)
    ON CONFLICT(email) DO UPDATE SET name=EXCLUDED.name,password_hash=EXCLUDED.password_hash,role=EXCLUDED.role`, [name, email.toLowerCase(), hash, role]);
  console.log(`Ready: ${email.toLowerCase()} (${role})`);
} catch (error) { console.error(error.message); process.exitCode = 1; } finally { await pool.end(); }
