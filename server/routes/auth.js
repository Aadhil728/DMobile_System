import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { pool } from '../db.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
const loginSchema = z.object({ email: z.string().email(), password: z.string().min(8), remember: z.boolean().default(false) });

router.post('/login', async (req, res, next) => {
  try {
    const input = loginSchema.parse(req.body);
    const { rows } = await pool.query('SELECT id,name,email,password_hash,role,is_active FROM users WHERE lower(email)=lower($1)', [input.email]);
    const user = rows[0];
    if (!user || !user.is_active || !await bcrypt.compare(input.password, user.password_hash)) return res.status(401).json({ error: 'Invalid email or password' });
    const maxAge = input.remember ? 30 * 24 * 60 * 60 * 1000 : undefined;
    const token = jwt.sign({ sub: user.id, name: user.name, email: user.email, role: user.role }, process.env.JWT_SECRET, { expiresIn: input.remember ? '30d' : '12h' });
    res.cookie('dmobile_session', token, { httpOnly: true, sameSite: 'lax', secure: process.env.COOKIE_SECURE === 'true', maxAge, path: '/' });
    res.json({ user: { id: user.id, name: user.name, email: user.email, role: user.role } });
  } catch (error) { next(error); }
});

router.post('/logout', (_req, res) => { res.clearCookie('dmobile_session', { path: '/' }); res.status(204).end(); });
router.get('/me', requireAuth, (req, res) => res.json({ user: req.user }));
export default router;
