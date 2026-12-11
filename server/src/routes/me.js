import { Router } from 'express';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import { Resume, CoverLetter, JobApp } from '../models.js';
import { UPLOADS } from '../db.js';
import { v, err, rand } from '../mw.js';
import { publicUser } from './auth.js';

const r = Router();
const photo = multer({
  storage: multer.diskStorage({
    destination: (req, f, cb) => { const d = path.join(UPLOADS, req.user.id); fs.mkdirSync(d, { recursive: true }); cb(null, d); },
    filename: (req, f, cb) => cb(null, `photo-${rand(4)}${path.extname(f.originalname).toLowerCase()}`),
  }),
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (req, f, cb) => cb(/^image\/(png|jpe?g|webp)$/.test(f.mimetype) ? null : err(400, 'Only PNG, JPG or WebP images'), /^image\/(png|jpe?g|webp)$/.test(f.mimetype)),
});

r.patch('/', v(z.object({ name: z.string().trim().min(2).max(60).optional(), theme: z.enum(['light', 'dark']).optional(), colors: z.array(z.string().regex(/^#[0-9a-f]{6}$/i)).max(12).optional(), onboarding: z.record(z.any()).optional() })), async (req, res) => {
  const { onboarding, ...rest } = req.body;
  Object.assign(req.user, rest);
  if (onboarding) { req.user.onboarding = { ...req.user.onboarding, ...onboarding }; req.user.markModified('onboarding'); }
  await req.user.save();
  res.ok({ user: publicUser(req.user) });
});

r.patch('/password', v(z.object({ current: z.string(), next: z.string().min(8).regex(/[A-Za-z]/, 'Use letters and numbers').regex(/\d/, 'Use letters and numbers') })), async (req, res) => {
  if (!(await bcrypt.compare(req.body.current, req.user.passwordHash))) throw err(400, 'Current password is wrong', { current: 'Wrong password' });
  req.user.passwordHash = await bcrypt.hash(req.body.next, 10);
  await req.user.save();
  res.ok({});
});

r.post('/photo', photo.single('file'), (req, res) => {
  if (!req.file) throw err(400, 'Choose an image');
  res.ok({ url: `/uploads/${req.user.id}/${req.file.filename}` });
});

r.get('/export', async (req, res) => {
  const [resumes, covers, jobs] = await Promise.all([Resume.find({ userId: req.user._id, deletedAt: null }), CoverLetter.find({ userId: req.user._id }), JobApp.find({ userId: req.user._id })]);
  res.attachment('my-career-forge-data.json').json({ user: publicUser(req.user), resumes, coverLetters: covers, jobApplications: jobs });
});

// soft delete: account is locked immediately and the email is freed; data stays for the retention window
r.delete('/', v(z.object({ password: z.string() })), async (req, res) => {
  if (!(await bcrypt.compare(req.body.password, req.user.passwordHash))) throw err(400, 'Password is wrong', { password: 'Wrong password' });
  Object.assign(req.user, { status: 'deleted', deletedAt: new Date(), sessions: [], email: `deleted+${req.user.id}@deleted.local` });
  await req.user.save();
  res.clearCookie('at', { path: '/' }).clearCookie('rt', { path: '/api/v1/auth' }).ok({});
});

export default r;
