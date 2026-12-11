import { Router } from 'express';
import { z } from 'zod';
import { emptyContent, emptyCustom } from '@cf/shared';
import { Resume, Template } from '../models.js';
import { settings } from '../config.js';
import { v, err, track } from '../mw.js';

const r = Router();
const mine = (req, extra = {}) => ({ _id: req.params.id, userId: req.user._id, deletedAt: null, ...extra });
const find = async (req) => (await Resume.findOne(mine(req))) || Promise.reject(err(404, 'Resume not found'));
const SNAP_EVERY = 2 * 60 * 1000, SNAP_MAX = 15;

r.get('/', async (req, res) => res.ok(await Resume.find({ userId: req.user._id, deletedAt: null }).select('-versions').sort('-updatedAt')));

r.post('/', v(z.object({ title: z.string().trim().max(80).optional(), templateId: z.string().optional() })), async (req, res) => {
  const limit = (await settings()).freeResumeLimit;
  if (req.user.plan === 'free' && req.user.role === 'user' && (await Resume.countDocuments({ userId: req.user._id, deletedAt: null })) >= limit)
    throw err(403, `Free plan allows ${limit} resumes. Delete one to create another.`);
  const o = req.user.onboarding || {};
  const tpl = req.body.templateId
    ? await Template.findById(req.body.templateId)
    : await Template.findOne({ slug: /^Fresher/.test(o.level) ? 'fresher-starter' : 'modern-two-column', status: 'published' }) || await Template.findOne({ status: 'published' });
  const content = emptyContent();
  Object.assign(content.basics, { name: req.user.name, email: req.user.email, title: o.role || '' });
  const resume = await Resume.create({ userId: req.user._id, title: req.body.title || 'Untitled resume', templateId: tpl?._id, content, customization: emptyCustom() });
  if (tpl) await Template.updateOne({ _id: tpl._id }, { $inc: { usageCount: 1 } });
  track({ resumes: 1 });
  res.ok(resume, 201);
});

r.get('/:id', async (req, res) => res.ok(await find(req)));

// autosave target: also keeps a rolling history (one snapshot every 2 minutes of editing)
r.patch('/:id', v(z.object({
  title: z.string().trim().max(80).optional(),
  templateId: z.string().optional(),
  content: z.object({ basics: z.object({}).passthrough() }).passthrough().optional(),
  customization: z.object({}).passthrough().optional(),
})), async (req, res) => {
  const resume = await find(req);
  const { templateId, ...rest } = req.body;
  if (templateId && String(resume.templateId) !== templateId) {
    if (!(await Template.exists({ _id: templateId, status: 'published' }))) throw err(400, 'That template is not available');
    await Template.updateOne({ _id: templateId }, { $inc: { usageCount: 1 } });
    resume.templateId = templateId;
  }
  Object.assign(resume, rest);
  const last = resume.versions.at(-1);
  if (req.body.content && (!last || Date.now() - last.at > SNAP_EVERY)) {
    resume.versions = [...resume.versions, { at: Date.now(), content: resume.content, customization: resume.customization, templateId: resume.templateId }].slice(-SNAP_MAX);
  }
  await resume.save();
  res.ok({ updatedAt: resume.updatedAt });
});

r.delete('/:id', async (req, res) => {
  await (await find(req)).updateOne({ deletedAt: new Date() });
  res.ok({});
});

r.post('/:id/duplicate', async (req, res) => {
  const src = await find(req);
  const limit = (await settings()).freeResumeLimit;
  if (req.user.plan === 'free' && req.user.role === 'user' && (await Resume.countDocuments({ userId: req.user._id, deletedAt: null })) >= limit)
    throw err(403, `Free plan allows ${limit} resumes.`);
  res.ok(await Resume.create({ userId: req.user._id, title: `${src.title} (copy)`, templateId: src.templateId, content: src.content, customization: src.customization }), 201);
});

r.get('/:id/versions', async (req, res) => res.ok((await find(req)).versions.map((x, i) => ({ index: i, at: x.at })).reverse()));

r.post('/:id/restore', v(z.object({ index: z.number().int().min(0) })), async (req, res) => {
  const resume = await find(req);
  const ver = resume.versions[req.body.index];
  if (!ver) throw err(404, 'Version not found');
  resume.versions = [...resume.versions, { at: Date.now(), content: resume.content, customization: resume.customization, templateId: resume.templateId }].slice(-SNAP_MAX); // restore is undoable
  Object.assign(resume, { content: ver.content, customization: ver.customization, templateId: ver.templateId });
  await resume.save();
  res.ok(resume);
});

export default r;
