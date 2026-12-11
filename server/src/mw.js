import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';
import { ZodError } from 'zod';
import { User, AuditLog, Daily } from './models.js';
import { settings } from './config.js';

const SECRET = () => process.env.JWT_SECRET || 'dev-only-secret-change-me';
export const err = (status, message, fields) => Object.assign(new Error(message), { status, fields });
export const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
export const rand = (n = 24) => crypto.randomBytes(n).toString('hex');

// ---- roles: least privilege, enforced here on the server and mirrored by hiding things in the UI
export const PERMS = {
  users_view: ['support', 'super_admin'],
  users_manage: ['support', 'super_admin'], // suspend / ban / delete
  users_tier: ['super_admin'], // tier, test accounts
  impersonate: ['support', 'super_admin'],
  templates: ['content_admin', 'super_admin'],
  phrases: ['content_admin', 'super_admin'],
  flags: ['super_admin'],
  audit: ['super_admin'],
  analytics: ['support', 'content_admin', 'super_admin'],
  analytics_full: ['super_admin'],
  staff: ['super_admin'],
  settings: ['super_admin'],
};
export const can = (role, p) => PERMS[p]?.includes(role);
export const permsOf = (role) => Object.keys(PERMS).filter((p) => can(role, p));
export const need = (p) => (req, res, next) => (can(req.user.role, p) ? next() : next(err(403, 'Your role cannot do this')));

// ---- sessions: short access token + rotating refresh token, both httpOnly cookies
const base = { httpOnly: true, sameSite: 'lax', secure: false };
export const accessCookie = (res, user, imp) =>
  res.cookie('at', jwt.sign({ id: user.id, role: user.role, imp }, SECRET(), { expiresIn: '15m' }), { ...base, maxAge: 15 * 60 * 1000, path: '/' });

export async function startSession(res, user) {
  const jti = rand(12);
  user.sessions = [...user.sessions.slice(-4), jti]; // up to 5 devices
  await user.save();
  accessCookie(res, user);
  res.cookie('rt', jwt.sign({ id: user.id, jti }, SECRET() + 'r', { expiresIn: '7d' }), { ...base, maxAge: 7 * 864e5, path: '/api/v1/auth' });
}

export async function refreshSession(req, res) {
  let p;
  try { p = jwt.verify(req.cookies.rt || '', SECRET() + 'r'); } catch { throw err(401, 'Please log in again'); }
  const user = await User.findById(p.id);
  if (!user || user.status !== 'active' || !user.sessions.includes(p.jti)) throw err(401, 'Please log in again');
  user.sessions = user.sessions.filter((s) => s !== p.jti); // rotation: the old refresh token dies here
  await startSession(res, user);
  return user;
}

export async function auth(req, res, next) {
  let p;
  try { p = jwt.verify(req.cookies.at || '', SECRET()); } catch { throw err(401, 'Session expired'); }
  const user = await User.findById(p.id);
  if (!user || user.status === 'deleted') throw err(401, 'Session expired');
  if (user.status !== 'active') throw err(403, `Account ${user.status}`);
  if (p.imp && req.method !== 'GET' && !req.originalUrl.endsWith('/end-impersonation')) throw err(403, 'Read-only while impersonating');
  req.user = user;
  req.imp = p.imp;
  next();
}

// ---- helpers
export const v = (schema) => (req, res, next) => { req.body = schema.parse(req.body); next(); };

export const audit = (req, action, targetType, targetId, { before, after, reason } = {}) =>
  AuditLog.create({
    actorId: req.imp?.by || req.user._id, actorRole: req.user.role, action, targetType, targetId: String(targetId ?? ''),
    reason, before, after, ip: req.ip, userAgent: req.get('user-agent'),
  });

export const today = () => new Date().toISOString().slice(0, 10);
export const track = (inc, date = today()) => Daily.updateOne({ date }, { $inc: inc }, { upsert: true }).catch(() => {});

export async function maintenance(req, res, next) {
  if (!(await settings()).maintenance || /^\/(auth|public)/.test(req.path)) return next();
  try { await auth(req, res, () => {}); } catch { /* guests are blocked below */ }
  if (req.user && req.user.role !== 'user') return next();
  next(err(503, 'Career Forge is under maintenance. Please check back soon.'));
}

export function errorHandler(e, req, res, _next) {
  if (e instanceof ZodError) {
    const fields = Object.fromEntries(e.issues.map((i) => [i.path.join('.') || 'form', i.message]));
    return res.status(400).json({ ok: false, error: { message: Object.values(fields)[0], fields } });
  }
  if (e.code === 11000) return res.status(409).json({ ok: false, error: { message: 'Already exists' } });
  if (e.name === 'CastError') return res.status(400).json({ ok: false, error: { message: 'Invalid id' } });
  if (!e.status) console.error(e);
  res.status(e.status || 500).json({ ok: false, error: { message: e.status ? e.message : 'Something went wrong', fields: e.fields } });
}

// dev mailbox: real tokens, the "email" is printed here and returned to the UI until a mail provider is wired in
export const DEV_MAIL = process.env.DEV_MAIL !== 'false';
export const mail = (to, subject, link) => {
  console.log(`\n  ✉  [dev mail] to ${to}: ${subject}\n     ${link}\n`);
  return DEV_MAIL ? link : undefined;
};
export const APP_URL = process.env.APP_URL || 'http://localhost:5173';
