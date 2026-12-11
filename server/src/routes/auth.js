import { Router } from 'express';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import fs from 'node:fs';
import path from 'node:path';
import { User } from '../models.js';
import { UPLOADS } from '../db.js';
import { flagOn } from '../config.js';
import { auth, v, err, sha, rand, startSession, refreshSession, accessCookie, permsOf, mail, track, today, audit, APP_URL, DEV_MAIL } from '../mw.js';

const r = Router();
const password = z.string().min(8, 'Password needs at least 8 characters').max(100).regex(/[A-Za-z]/, 'Use letters and numbers').regex(/\d/, 'Use letters and numbers');

export const publicUser = (u) => ({
  id: u.id, name: u.name, email: u.email, role: u.role, plan: u.plan, theme: u.theme, colors: u.colors, onboarding: u.onboarding, emailVerified: u.emailVerified, createdAt: u.createdAt,
});

r.post('/register', v(z.object({ name: z.string().trim().min(2).max(60), email: z.string().trim().email(), password, consent: z.literal(true, { errorMap: () => ({ message: 'Please accept the terms to continue' }) }) })), async (req, res) => {
  if (!(await flagOn('signups'))) throw err(403, 'Signups are paused right now');
  const { name, email, password: pw } = req.body;
  if (await User.exists({ email: email.toLowerCase() })) throw err(409, 'This email is already registered', { email: 'Already registered' });
  const token = rand();
  const user = await User.create({ name, email, passwordHash: await bcrypt.hash(pw, 10), verifyHash: sha(token), consentAt: new Date() });
  fs.mkdirSync(path.join(UPLOADS, user.id), { recursive: true }); // every user gets a folder: photos + exports
  track({ signups: 1 });
  res.ok({ email: user.email, devLink: mail(user.email, 'Confirm your email', `${APP_URL}/verify?token=${token}`) }, 201);
});

r.post('/verify-email', v(z.object({ token: z.string() })), async (req, res) => {
  const user = await User.findOne({ verifyHash: sha(req.body.token) });
  if (!user) throw err(400, 'This confirmation link is invalid or already used');
  user.emailVerified = true;
  user.verifyHash = undefined;
  user.lastLoginAt = new Date();
  await startSession(res, user); // confirming also signs the user in
  res.ok({ user: publicUser(user) });
});

r.post('/login', v(z.object({ email: z.string().trim().email(), password: z.string().min(1) })), async (req, res) => {
  const user = await User.findOne({ email: req.body.email.toLowerCase() });
  if (!user || user.status === 'deleted' || !(await bcrypt.compare(req.body.password, user.passwordHash || ''))) throw err(401, 'Wrong email or password');
  if (user.status !== 'active') throw err(403, `Your account is ${user.status}${user.statusReason ? `: ${user.statusReason}` : ''}`);
  if (!user.emailVerified) throw err(403, 'Please confirm your email first', { code: 'unverified' });
  if (!user.lastLoginAt || user.lastLoginAt.toISOString().slice(0, 10) !== today()) track({ active: 1 });
  user.lastLoginAt = new Date();
  await startSession(res, user);
  res.ok({ user: publicUser(user) });
});

r.post('/refresh', async (req, res) => res.ok({ user: publicUser(await refreshSession(req, res)) }));

r.post('/logout', async (req, res) => {
  res.clearCookie('at', { path: '/' }).clearCookie('rt', { path: '/api/v1/auth' });
  res.ok({});
});

r.post('/forgot-password', v(z.object({ email: z.string().trim().email() })), async (req, res) => {
  const user = await User.findOne({ email: req.body.email.toLowerCase(), status: 'active' });
  let devLink;
  if (user) {
    const token = rand();
    user.resetHash = sha(token);
    user.resetExp = new Date(Date.now() + 30 * 60 * 1000);
    await user.save();
    devLink = mail(user.email, 'Reset your password', `${APP_URL}/reset?token=${token}`);
  }
  res.ok({ devLink }); // always ok so emails can't be probed
});

r.post('/reset-password', v(z.object({ token: z.string(), password })), async (req, res) => {
  const user = await User.findOne({ resetHash: sha(req.body.token), resetExp: { $gt: new Date() } });
  if (!user) throw err(400, 'This reset link is invalid or expired');
  user.passwordHash = await bcrypt.hash(req.body.password, 10);
  user.resetHash = user.resetExp = undefined;
  user.sessions = []; // sign out everywhere
  await user.save();
  res.ok({});
});

r.get('/me', auth, (req, res) => res.ok({ user: publicUser(req.user), perms: permsOf(req.user.role), imp: req.imp || null, devMail: DEV_MAIL }));

r.post('/end-impersonation', auth, async (req, res) => {
  if (!req.imp) throw err(400, 'Not impersonating');
  const admin = await User.findById(req.imp.by);
  accessCookie(res, admin);
  await audit({ user: admin, ip: req.ip, get: (h) => req.get(h) }, 'user.impersonation_end', 'user', req.user.id);
  res.ok({});
});

export default r;
