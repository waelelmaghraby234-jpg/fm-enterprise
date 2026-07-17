// ═══════════════════════════════════════════════════════════════
// FM Enterprise — Auth Middleware
// ═══════════════════════════════════════════════════════════════
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';

const JWT_SECRET = process.env.JWT_SECRET || 'fm-enterprise-secret-2024-change-in-production';
const JWT_EXPIRES = '7d';

export const hashPassword  = (pw) => bcrypt.hashSync(pw, 12);
export const checkPassword = (pw, hash) => bcrypt.compareSync(pw, hash);

export const signToken = (payload) =>
  jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES });

export const verifyToken = (token) => {
  try { return jwt.verify(token, JWT_SECRET); }
  catch { return null; }
};

export const requireAuth = (req, res, next) => {
  const header = req.headers.authorization || '';
  const token  = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'غير مصرح — يرجى تسجيل الدخول' });
  const payload = verifyToken(token);
  if (!payload) return res.status(401).json({ error: 'الجلسة منتهية — سجّل الدخول مجدداً' });
  req.user = payload;
  next();
};
