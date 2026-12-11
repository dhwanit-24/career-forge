import 'express-async-errors';
import express from 'express';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import mongoSanitize from 'express-mongo-sanitize';
import rateLimit from 'express-rate-limit';
import { UPLOADS } from './db.js';
import { auth, errorHandler, maintenance, permsOf } from './mw.js';
import { settings, flags, aiReady } from './config.js';
import authRoutes from './routes/auth.js';
import meRoutes from './routes/me.js';
import resumeRoutes from './routes/resumes.js';
import exportRoutes from './routes/exports.js';
import aiRoutes from './routes/ai.js';
import adminRoutes from './routes/admin.js';
import { templates, phrases, covers, jobs } from './routes/library.js';

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(helmet({ contentSecurityPolicy: false, crossOriginResourcePolicy: { policy: 'same-site' } }));
  app.use(express.json({ limit: '1mb' }), cookieParser(), mongoSanitize());
  app.use((req, res, next) => { res.ok = (data, status = 200) => res.status(status).json({ ok: true, data }); next(); });

  // photos are public; exports and uploaded template files are not
  app.use('/uploads', (req, res, next) => (/\/(exports|_templates)(\/|$)/.test(req.path) ? res.sendStatus(404) : next()), express.static(UPLOADS, { index: false }));

  const api = express.Router();
  const limit = (max, windowMs = 10 * 60 * 1000) => rateLimit({ windowMs, max: process.env.NODE_ENV === 'test' ? 10000 : max, standardHeaders: true, legacyHeaders: false, message: { ok: false, error: { message: 'Too many attempts. Please wait a few minutes.' } } });

  api.get('/health', (req, res) => res.ok({ up: true }));
  api.get('/public/config', async (req, res) => {
    const s = await settings();
    res.ok({ flags: await flags(), banner: s.banner, maintenance: s.maintenance, onboarding: s.onboarding, freeResumeLimit: s.freeResumeLimit, ai: await aiReady() });
  });

  api.use(maintenance);
  api.use('/auth', limit(60), authRoutes);
  api.use('/me', auth, meRoutes);
  api.use('/resumes', auth, resumeRoutes);
  api.use('/templates', auth, templates);
  api.use('/phrases', auth, phrases);
  api.use('/exports', auth, limit(60, 5 * 60 * 1000), exportRoutes);
  api.use('/covers', auth, covers);
  api.use('/jobs', auth, jobs);
  api.use('/ai', auth, limit(20, 60 * 1000), aiRoutes);
  api.use('/admin', auth, (req, res, next) => (permsOf(req.user.role).length ? next() : res.status(403).json({ ok: false, error: { message: 'Staff only' } })), adminRoutes);
  api.use((req, res) => res.status(404).json({ ok: false, error: { message: 'Not found' } }));

  app.use('/api/v1', api);
  app.use(errorHandler);
  return app;
}
