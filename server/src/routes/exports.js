import { Router } from 'express';
import { z } from 'zod';
import fs from 'node:fs';
import { ExportJob, Resume, CoverLetter } from '../models.js';
import { flagOn } from '../config.js';
import { v, err } from '../mw.js';
import { runJob } from '../exporter.js';

const r = Router();
const FLAG = { pdf: 'export_pdf', docx: 'export_docx', jpg: 'export_image', png: 'export_image' };
const view = (j) => ({ id: j.id, format: j.format, status: j.status, name: j.name, size: j.size, pages: j.pages, error: j.error, durationMs: j.durationMs, expiresAt: j.expiresAt, createdAt: j.createdAt, available: j.status === 'done' && !!j.file });

r.post('/', v(z.object({
  resumeId: z.string().optional(), coverId: z.string().optional(),
  format: z.enum(['pdf', 'docx', 'jpg', 'png', 'txt', 'html', 'json']),
  options: z.object({ page: z.enum(['A4', 'Letter']).optional(), bw: z.boolean().optional(), transparent: z.boolean().optional(), quality: z.number().min(40).max(100).optional() }).optional(),
})), async (req, res) => {
  const { resumeId, coverId, format } = req.body;
  if (!resumeId === !coverId) throw err(400, 'Choose a resume or a cover letter');
  if (coverId && !['pdf', 'txt'].includes(format)) throw err(400, 'Cover letters export as PDF or TXT');
  if (FLAG[format] && !(await flagOn(FLAG[format]))) throw err(403, `The ${format.toUpperCase()} export is switched off right now. Try another format.`);
  const owned = resumeId ? await Resume.exists({ _id: resumeId, userId: req.user._id, deletedAt: null }) : await CoverLetter.exists({ _id: coverId, userId: req.user._id });
  if (!owned) throw err(404, 'Not found');
  const job = await ExportJob.create({ userId: req.user._id, resumeId, coverId, format, options: req.body.options });
  runJob(job.id); // queued, not awaited: the editor never waits on an export
  res.ok(view(job), 202);
});

r.get('/', async (req, res) => res.ok((await ExportJob.find({ userId: req.user._id }).sort('-createdAt').limit(40)).map(view)));

const own = async (req) => (await ExportJob.findOne({ _id: req.params.id, userId: req.user._id })) || Promise.reject(err(404, 'Export not found'));
r.get('/:id', async (req, res) => res.ok(view(await own(req))));
r.get('/:id/download', async (req, res) => {
  const j = await own(req);
  if (j.status !== 'done' || !j.file || !fs.existsSync(j.file)) throw err(410, 'This download has expired. Export again.');
  res.download(j.file, j.name);
});

export default r;
