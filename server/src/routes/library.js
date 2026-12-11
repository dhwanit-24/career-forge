// Small user-facing modules: templates list, phrase libraries, cover letters, job tracker.
import { Router } from 'express';
import { z } from 'zod';
import { Template, Phrase, CoverLetter, JobApp } from '../models.js';
import { v, err } from '../mw.js';
import { flagOn } from '../config.js';

export const templates = Router();
templates.get('/', async (req, res) => res.ok(await Template.find({ status: 'published' }).select('-history -docxFile').sort('createdAt')));
templates.get('/:id', async (req, res) => res.ok((await Template.findOne({ _id: req.params.id, status: 'published' }).select('-history -docxFile')) || Promise.reject(err(404, 'Template not found'))));

export const phrases = Router();
phrases.get('/', async (req, res) => {
  const q = { active: true, ...(req.query.sector && { sector: req.query.sector }), ...(req.query.type && { type: req.query.type }) };
  res.ok(await Phrase.find(q).select('sector type text').limit(300));
});

// generic per-user CRUD
const crud = (Model, flag, body) => {
  const r = Router();
  r.use(async (req, res, next) => (flag && !(await flagOn(flag)) ? next(err(403, 'This feature is switched off by an admin')) : next()));
  r.get('/', async (req, res) => res.ok(await Model.find({ userId: req.user._id }).sort('order -updatedAt')));
  r.post('/', v(body), async (req, res) => res.ok(await Model.create({ ...req.body, userId: req.user._id }), 201));
  r.patch('/:id', v(body.partial()), async (req, res) => {
    const doc = await Model.findOneAndUpdate({ _id: req.params.id, userId: req.user._id }, req.body, { new: true });
    res.ok(doc || (await Promise.reject(err(404, 'Not found'))));
  });
  r.delete('/:id', async (req, res) => { await Model.deleteOne({ _id: req.params.id, userId: req.user._id }); res.ok({}); });
  return r;
};
const s = (n = 200) => z.string().trim().max(n).optional();

export const covers = crud(CoverLetter, 'cover_letters', z.object({ title: s(80), resumeId: z.string().optional(), recipient: s(), company: s(), jobTitle: s(), body: s(6000) }));
export const jobs = crud(JobApp, 'tracker', z.object({
  company: z.string().trim().min(1).max(100), role: s(100), link: s(500), notes: s(2000), resumeId: z.string().optional().nullable(),
  appliedAt: z.string().optional().nullable(), order: z.number().optional(), status: z.enum(['applied', 'interviewing', 'offered', 'rejected']).optional(),
}));
// kanban drag & drop: one call saves a column's order
jobs.post('/reorder', v(z.object({ items: z.array(z.object({ id: z.string(), status: z.enum(['applied', 'interviewing', 'offered', 'rejected']), order: z.number() })).max(200) })), async (req, res) => {
  await JobApp.bulkWrite(req.body.items.map((i) => ({ updateOne: { filter: { _id: i.id, userId: req.user._id }, update: { status: i.status, order: i.order } } })));
  res.ok({});
});
