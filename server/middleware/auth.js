import jwt from 'jsonwebtoken';
import { pool } from '../db.js';

export async function requireAuth(req, res, next) {
  const token = req.cookies?.dmobile_session;
  if (!token) return res.status(401).json({ error: 'Authentication required' });
  let claims;
  try { claims = jwt.verify(token, process.env.JWT_SECRET); }
  catch { return res.status(401).json({ error: 'Session expired' }); }
  try {
    // A valid token is not enough: the account must still exist and be active, and its role may have changed.
    const { rows } = await pool.query('SELECT name,email,role,is_active FROM users WHERE id=$1', [claims.sub]);
    if (!rows[0]?.is_active) return res.status(401).json({ error: 'Session expired' });
    req.user = { ...claims, name: rows[0].name, email: rows[0].email, role: rows[0].role };
    next();
  } catch (error) { next(error); }
}

export function requireRole(...roles) {
  return (req, res, next) => roles.includes(req.user?.role)
    ? next()
    : res.status(403).json({ error: 'Insufficient permission' });
}
