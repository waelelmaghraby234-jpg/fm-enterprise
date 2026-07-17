// ═══════════════════════════════════════════════════════════════
// FM Enterprise — Main Server
// ═══════════════════════════════════════════════════════════════
import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import rateLimit from 'express-rate-limit';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

import { Q } from './db.js';
import { hashPassword, checkPassword, signToken, requireAuth } from './auth.js';

const __dir  = dirname(fileURLToPath(import.meta.url));
const app    = express();
const PORT   = process.env.PORT || 3000;

// ── MIDDLEWARE ────────────────────────────────────────────────
app.use(compression());
app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors({ origin: process.env.ALLOWED_ORIGIN || '*' }));
app.use(express.json({ limit: '10mb' }));
app.use(express.static(join(__dir, '../public')));

const limiter = rateLimit({ windowMs: 15*60*1000, max: 100, message: { error: 'طلبات كثيرة — انتظر قليلاً' }});
app.use('/api/', limiter);

const authLimiter = rateLimit({ windowMs: 15*60*1000, max: 10, message: { error: 'محاولات كثيرة — انتظر 15 دقيقة' }});

// ── HEALTH ────────────────────────────────────────────────────
app.get('/api/health', (_, res) => res.json({ status: 'ok', service: 'FM Enterprise', version: '1.0.0' }));

// ══════════════════════════════════════════════════════════════
// AUTH ROUTES
// ══════════════════════════════════════════════════════════════

// POST /api/auth/setup — Create first admin (only if no users exist)
app.post('/api/auth/setup', authLimiter, (req, res) => {
  try {
    const { username, password, full_name } = req.body;
    if (!username || !password || !full_name)
      return res.status(400).json({ error: 'يرجى تعبئة جميع الحقول' });
    if (Q.countUsers.get().n > 0)
      return res.status(403).json({ error: 'النظام مُعدّ مسبقاً — تواصل مع المدير' });
    if (password.length < 8)
      return res.status(400).json({ error: 'كلمة المرور يجب أن تكون 8 أحرف على الأقل' });

    const hashed = hashPassword(password);
    const result = Q.createUser.run(username.toLowerCase().trim(), hashed, full_name, 'admin');
    Q.log.run(result.lastInsertRowid, null, 'SETUP', 'First admin created', req.ip);

    const token = signToken({ id: result.lastInsertRowid, username, role: 'admin' });
    res.json({ success: true, token, user: { username, full_name, role: 'admin' },
               message: 'تم إنشاء الحساب بنجاح — مرحباً بك في FM Enterprise' });
  } catch (e) {
    if (e.message.includes('UNIQUE')) return res.status(409).json({ error: 'اسم المستخدم موجود مسبقاً' });
    res.status(500).json({ error: 'خطأ في إنشاء الحساب' });
  }
});

// POST /api/auth/login
app.post('/api/auth/login', authLimiter, (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password)
      return res.status(400).json({ error: 'يرجى إدخال اسم المستخدم وكلمة المرور' });

    const user = Q.getUserByName.get(username.toLowerCase().trim());
    if (!user || !checkPassword(password, user.password))
      return res.status(401).json({ error: 'اسم المستخدم أو كلمة المرور غير صحيحة' });

    Q.updateLogin.run(user.id);
    Q.log.run(user.id, null, 'LOGIN', null, req.ip);

    const token = signToken({ id: user.id, username: user.username, role: user.role });
    res.json({
      success: true, token,
      user: { id: user.id, username: user.username, full_name: user.full_name, role: user.role, last_login: user.last_login },
      message: `مرحباً ${user.full_name}`
    });
  } catch (e) {
    res.status(500).json({ error: 'خطأ في تسجيل الدخول' });
  }
});

// GET /api/auth/me
app.get('/api/auth/me', requireAuth, (req, res) => {
  const user = Q.getUserById.get(req.user.id);
  if (!user) return res.status(404).json({ error: 'المستخدم غير موجود' });
  res.json({ user });
});

// GET /api/auth/setup-required — check if setup needed
app.get('/api/auth/setup-required', (_, res) => {
  res.json({ required: Q.countUsers.get().n === 0 });
});

// ══════════════════════════════════════════════════════════════
// PROJECTS ROUTES
// ══════════════════════════════════════════════════════════════

// GET /api/projects — list all projects for user
app.get('/api/projects', requireAuth, (req, res) => {
  const projects = Q.listProjects.all(req.user.id);
  res.json({ projects });
});

// GET /api/projects/:id — get single project with full data
app.get('/api/projects/:id', requireAuth, (req, res) => {
  const project = Q.getProject.get(req.params.id, req.user.id);
  if (!project) return res.status(404).json({ error: 'المشروع غير موجود' });
  res.json({ project: { ...project, data: JSON.parse(project.data) } });
});

// POST /api/projects — create or update project
app.post('/api/projects', requireAuth, (req, res) => {
  try {
    const { id, name, location, type, currency, data } = req.body;
    if (!id || !name || !data) return res.status(400).json({ error: 'بيانات المشروع ناقصة' });

    Q.saveProject.run(id, req.user.id, name, location||'', type||'hotel', currency||'USD', JSON.stringify(data));
    Q.log.run(req.user.id, id, 'SAVE_PROJECT', name, req.ip);

    res.json({ success: true, message: `تم حفظ "${name}" بنجاح ✓` });
  } catch (e) {
    res.status(500).json({ error: 'خطأ في حفظ المشروع: ' + e.message });
  }
});

// DELETE /api/projects/:id
app.delete('/api/projects/:id', requireAuth, (req, res) => {
  const result = Q.deleteProject.run(req.params.id, req.user.id);
  if (result.changes === 0) return res.status(404).json({ error: 'المشروع غير موجود' });
  Q.log.run(req.user.id, req.params.id, 'DELETE_PROJECT', null, req.ip);
  res.json({ success: true, message: 'تم حذف المشروع' });
});

// ── SPA fallback ──────────────────────────────────────────────
app.get('*', (_, res) => res.sendFile(join(__dir, '../public/index.html')));

// ── START ─────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`
  ╔═══════════════════════════════════════╗
  ║   FM Enterprise — Server Running      ║
  ║   http://localhost:${PORT}               ║
  ╚═══════════════════════════════════════╝
  `);
});
